package main

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"path"
	"strings"
	"sync/atomic"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// shutdownTimeout bounds the whole stop sequence after a stop signal: the
// not-ready interval plus draining in-flight requests.
const shutdownTimeout = 10 * time.Second

// defaultReadyDrainDelay is how long the server keeps accepting requests while
// /readyz reports 503, so health checkers observe it before the listener closes.
// It is part of shutdownTimeout, not added to it.
const defaultReadyDrainDelay = 2 * time.Second

// BuildInfo is the version metadata reported by /api/version.
type BuildInfo struct {
	Version string `json:"version"`
	Commit  string `json:"commit"`
}

// App holds the shared state of the HTTP server.
type App struct {
	logger  *slog.Logger
	build   BuildInfo
	allowed []netip.Prefix
	web     fs.FS // nil when the binary is built without embedded web assets
	ready   atomic.Bool
	// readyDrainDelay is the not-ready interval before Shutdown; see
	// defaultReadyDrainDelay. It is capped below shutdownTimeout.
	readyDrainDelay time.Duration
}

// NewApp creates an App. web may be nil.
func NewApp(logger *slog.Logger, build BuildInfo, allowed []netip.Prefix, web fs.FS) *App {
	return &App{logger: logger, build: build, allowed: allowed, web: web, readyDrainDelay: defaultReadyDrainDelay}
}

// Ready reports whether the server currently accepts traffic.
func (a *App) Ready() bool { return a.ready.Load() }

// SetReady updates the readiness state reported by /readyz.
func (a *App) SetReady(v bool) { a.ready.Store(v) }

// Handler builds the HTTP handler shared by development and release builds.
func (a *App) Handler() http.Handler {
	r := chi.NewRouter()
	r.Use(a.logRequests)
	r.Use(middleware.Recoverer)
	if len(a.allowed) > 0 {
		r.Use(a.restrictPeers)
	}

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	r.Get("/readyz", func(w http.ResponseWriter, _ *http.Request) {
		if !a.Ready() {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "not_ready"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})

	api := chi.NewRouter()
	api.Get("/version", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, a.build)
	})
	api.NotFound(writeAPINotFound)
	api.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) {
		// A custom chi handler does not receive the allowed methods, so
		// rebuild the Allow header by matching the route for each method.
		if allow := allowedMethods(api, r); len(allow) > 0 {
			w.Header().Set("Allow", strings.Join(allow, ", "))
		}
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method_not_allowed"})
	})
	r.Mount("/api", api)

	r.NotFound(a.serveWeb)
	return r
}

// writeJSON writes v as a JSON response that clients must not cache.
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeAPINotFound(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found"})
}

// probeMethods are the methods checked when building an Allow header.
var probeMethods = []string{
	http.MethodGet, http.MethodHead, http.MethodPost, http.MethodPut,
	http.MethodPatch, http.MethodDelete, http.MethodOptions,
}

// allowedMethods lists the methods router accepts for the request's route path.
func allowedMethods(router *chi.Mux, r *http.Request) []string {
	routePath := r.URL.Path
	if rctx := chi.RouteContext(r.Context()); rctx != nil && rctx.RoutePath != "" {
		routePath = rctx.RoutePath
	}
	var allow []string
	for _, m := range probeMethods {
		if router.Match(chi.NewRouteContext(), m, routePath) {
			allow = append(allow, m)
		}
	}
	return allow
}

// serveWeb serves embedded web assets. Extensionless paths fall back to
// index.html for client-side routing, except inside an existing asset
// directory; other missing files return 404.
func (a *App) serveWeb(w http.ResponseWriter, r *http.Request) {
	// chi routes on the escaped path, so /ap%69/x bypasses the /api mount.
	// Check the decoded path so API paths never reach the web fallback.
	if clean := path.Clean("/" + r.URL.Path); clean == "/api" || strings.HasPrefix(clean, "/api/") {
		writeAPINotFound(w, r)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
		return
	}
	if a.web == nil {
		http.NotFound(w, r)
		return
	}

	name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
	if name == "" {
		name = "index.html"
	}
	info, err := fs.Stat(a.web, name)
	if err != nil || info.IsDir() {
		if path.Ext(name) != "" || inAssetDir(a.web, name) {
			http.NotFound(w, r)
			return
		}
		name = "index.html"
		if _, err := fs.Stat(a.web, name); err != nil {
			http.NotFound(w, r)
			return
		}
	}
	if name == "index.html" {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFileFS(w, r, a.web, name)
}

// inAssetDir reports whether name lies below a top-level directory of web,
// such as assets/missing. Those paths are asset requests, not client routes.
func inAssetDir(web fs.FS, name string) bool {
	first, _, nested := strings.Cut(name, "/")
	if !nested {
		return false
	}
	info, err := fs.Stat(web, first)
	return err == nil && info.IsDir()
}

// restrictPeers rejects requests whose TCP peer address is outside the
// allowed prefixes. Forwarding headers are intentionally ignored.
func (a *App) restrictPeers(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !a.peerAllowed(r.RemoteAddr) {
			http.Error(w, http.StatusText(http.StatusForbidden), http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (a *App) peerAllowed(remoteAddr string) bool {
	ap, err := netip.ParseAddrPort(remoteAddr)
	if err != nil {
		return false
	}
	addr := ap.Addr().Unmap().WithZone("")
	for _, p := range a.allowed {
		if p.Contains(addr) {
			return true
		}
	}
	return false
}

// logRequests records method, path, status and duration. The query string,
// headers, bodies and peer addresses are not logged to avoid recording user data.
func (a *App) logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
		next.ServeHTTP(ww, r)
		status := ww.Status()
		if status == 0 {
			status = http.StatusOK
		}
		a.logger.LogAttrs(r.Context(), slog.LevelInfo, "request",
			slog.String("method", r.Method),
			slog.String("path", r.URL.Path),
			slog.Int("status", status),
			slog.Duration("duration", time.Since(start)),
		)
	})
}

// Serve runs the HTTP server on ln until ctx is cancelled. It then marks the
// app not ready, keeps serving for readyDrainDelay so /readyz returns 503, and
// drains in-flight requests. The whole sequence is bounded by shutdownTimeout.
func (a *App) Serve(ctx context.Context, ln net.Listener, handler http.Handler) error {
	srv := &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
		ErrorLog:          slog.NewLogLogger(a.logger.Handler(), slog.LevelWarn),
	}

	errCh := make(chan error, 1)
	go func() { errCh <- srv.Serve(ln) }()
	a.SetReady(true)
	a.logger.Info("server started", slog.String("addr", ln.Addr().String()))

	select {
	case err := <-errCh:
		a.SetReady(false)
		return err
	case <-ctx.Done():
	}

	a.SetReady(false)
	deadline := time.Now().Add(shutdownTimeout)
	delay := min(max(a.readyDrainDelay, 0), shutdownTimeout/2)
	a.logger.Info("shutting down",
		slog.Duration("timeout", shutdownTimeout),
		slog.Duration("ready_drain_delay", delay),
	)
	if delay > 0 {
		timer := time.NewTimer(delay)
		select {
		case <-timer.C:
		case err := <-errCh:
			timer.Stop()
			return err
		}
	}

	shutdownCtx, cancel := context.WithDeadline(context.Background(), deadline)
	defer cancel()
	err := srv.Shutdown(shutdownCtx)
	if serveErr := <-errCh; serveErr != nil && !errors.Is(serveErr, http.ErrServerClosed) {
		return serveErr
	}
	if err != nil {
		_ = srv.Close()
		return err
	}
	a.logger.Info("server stopped")
	return nil
}
