package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"syscall"
	"testing"
	"testing/fstest"
	"time"
)

func testLogger(buf *bytes.Buffer) *slog.Logger {
	if buf == nil {
		return slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	return slog.New(slog.NewTextHandler(buf, nil))
}

func newTestApp(allowed []netip.Prefix, web *fstest.MapFS) *App {
	var app *App
	if web != nil {
		app = NewApp(testLogger(nil), BuildInfo{Version: "dev", Commit: "local"}, allowed, *web)
	} else {
		app = NewApp(testLogger(nil), BuildInfo{Version: "dev", Commit: "local"}, allowed, nil)
	}
	app.SetReady(true)
	return app
}

func do(t *testing.T, h http.Handler, method, target string, mutate func(*http.Request)) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, nil)
	if mutate != nil {
		mutate(req)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func assertJSON(t *testing.T, rec *httptest.ResponseRecorder, status int, want map[string]string) {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("status = %d, want %d (body %q)", rec.Code, status, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("Content-Type = %q", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control = %q", cc)
	}
	var got map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("decode body %q: %v", rec.Body.String(), err)
	}
	if len(got) != len(want) {
		t.Fatalf("body = %v, want %v", got, want)
	}
	for k, v := range want {
		if got[k] != v {
			t.Errorf("body[%q] = %q, want %q", k, got[k], v)
		}
	}
}

func TestHTTPContract(t *testing.T) {
	h := newTestApp(nil, nil).Handler()

	assertJSON(t, do(t, h, http.MethodGet, "/healthz", nil), 200, map[string]string{"status": "ok"})
	assertJSON(t, do(t, h, http.MethodGet, "/readyz", nil), 200, map[string]string{"status": "ready"})
	assertJSON(t, do(t, h, http.MethodGet, "/api/version", nil), 200, map[string]string{"version": "dev", "commit": "local"})
}

func TestVersionUsesBuildInfo(t *testing.T) {
	app := NewApp(testLogger(nil), BuildInfo{Version: "1.2.3", Commit: "abc123"}, nil, nil)
	rec := do(t, app.Handler(), http.MethodGet, "/api/version", nil)
	assertJSON(t, rec, 200, map[string]string{"version": "1.2.3", "commit": "abc123"})
}

func TestReadyzNotReady(t *testing.T) {
	app := newTestApp(nil, nil)
	app.SetReady(false)
	rec := do(t, app.Handler(), http.MethodGet, "/readyz", nil)
	assertJSON(t, rec, 503, map[string]string{"status": "not_ready"})
}

func TestUnknownAPIReturns404(t *testing.T) {
	h := newTestApp(nil, nil).Handler()
	for _, p := range []string{"/api", "/api/", "/api/nope", "/api/version/extra"} {
		rec := do(t, h, http.MethodGet, p, nil)
		assertJSON(t, rec, 404, map[string]string{"error": "not_found"})
	}
}

func TestMethodNotAllowed(t *testing.T) {
	h := newTestApp(nil, nil).Handler()
	want := map[string]string{"/healthz": "GET", "/readyz": "GET", "/api/version": "GET", "/": "GET, HEAD"}
	for p, allow := range want {
		rec := do(t, h, http.MethodPost, p, nil)
		if rec.Code != http.StatusMethodNotAllowed {
			t.Errorf("POST %s = %d, want 405", p, rec.Code)
		}
		if got := strings.Join(rec.Header().Values("Allow"), ", "); got != allow {
			t.Errorf("POST %s Allow = %q, want %q", p, got, allow)
		}
	}
	assertJSON(t, do(t, h, http.MethodPost, "/api/version", nil), 405, map[string]string{"error": "method_not_allowed"})
}

func TestEscapedAPIPathsReturnJSON404(t *testing.T) {
	web := fstest.MapFS{"index.html": {Data: []byte("<!doctype html><title>Agent Officium</title>")}}
	for name, h := range map[string]http.Handler{
		"no web": newTestApp(nil, nil).Handler(),
		"web":    newTestApp(nil, &web).Handler(),
	} {
		for _, p := range []string{"/ap%69/missing", "/%61pi/settings", "/ap%69", "/api%2Fmissing", "/x/../ap%69/y"} {
			for _, m := range []string{http.MethodGet, http.MethodPost} {
				rec := do(t, h, m, p, nil)
				if rec.Code != http.StatusNotFound || strings.Contains(rec.Body.String(), "Agent Officium") {
					t.Errorf("%s: %s %s = %d %q, want JSON 404", name, m, p, rec.Code, rec.Body.String())
					continue
				}
				assertJSON(t, rec, 404, map[string]string{"error": "not_found"})
			}
		}
	}
}

func TestWebWithoutEmbeddedAssets(t *testing.T) {
	h := newTestApp(nil, nil).Handler()
	for _, p := range []string{"/", "/index.html", "/assets/app.js"} {
		if rec := do(t, h, http.MethodGet, p, nil); rec.Code != http.StatusNotFound {
			t.Errorf("GET %s = %d, want 404", p, rec.Code)
		}
	}
}

func TestWebWithEmbeddedAssets(t *testing.T) {
	web := fstest.MapFS{
		"index.html":    {Data: []byte("<!doctype html><title>Agent Officium</title>")},
		"assets/app.js": {Data: []byte("console.log(1)")},
	}
	h := newTestApp(nil, &web).Handler()

	rec := do(t, h, http.MethodGet, "/", nil)
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), "Agent Officium") {
		t.Fatalf("GET / = %d %q", rec.Code, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "text/html") {
		t.Errorf("GET / Content-Type = %q", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-cache" {
		t.Errorf("GET / Cache-Control = %q", cc)
	}

	rec = do(t, h, http.MethodGet, "/assets/app.js", nil)
	if rec.Code != 200 || rec.Body.String() != "console.log(1)" {
		t.Errorf("GET /assets/app.js = %d %q", rec.Code, rec.Body.String())
	}

	for _, p := range []string{"/assets/missing.js", "/assets/missing", "/assets/a/b", "/favicon.ico", "/../../etc/passwd.txt"} {
		if rec := do(t, h, http.MethodGet, p, nil); rec.Code != http.StatusNotFound {
			t.Errorf("GET %s = %d, want 404", p, rec.Code)
		}
	}

	// Extensionless paths fall back to the app entry for client-side routing.
	for _, p := range []string{"/settings", "/settings/profile", "/assets"} {
		rec := do(t, h, http.MethodGet, p, nil)
		if rec.Code != 200 || !strings.Contains(rec.Body.String(), "Agent Officium") {
			t.Errorf("GET %s = %d %q, want index", p, rec.Code, rec.Body.String())
		}
	}

	// Unknown API paths never fall back to the web entry.
	assertJSON(t, do(t, h, http.MethodGet, "/api/settings", nil), 404, map[string]string{"error": "not_found"})
}

func TestAllowedCIDR(t *testing.T) {
	allowed := []netip.Prefix{netip.MustParsePrefix("10.1.0.0/16"), netip.MustParsePrefix("fd00::/8")}
	h := newTestApp(allowed, nil).Handler()

	cases := []struct {
		remote string
		header string
		want   int
	}{
		{"10.1.2.3:5555", "", 200},
		{"[::ffff:10.1.2.3]:5555", "", 200},
		{"[fd00::1]:5555", "", 200},
		{"10.2.0.1:5555", "", 403},
		{"127.0.0.1:5555", "", 403},
		{"192.0.2.1:5555", "10.1.2.3", 403}, // forwarding headers are ignored
		{"garbage", "", 403},
	}
	for _, c := range cases {
		for _, p := range []string{"/healthz", "/readyz", "/api/version", "/"} {
			rec := do(t, h, http.MethodGet, p, func(r *http.Request) {
				r.RemoteAddr = c.remote
				if c.header != "" {
					r.Header.Set("X-Forwarded-For", c.header)
					r.Header.Set("X-Real-IP", c.header)
					r.Header.Set("Forwarded", "for="+c.header)
				}
			})
			want := c.want
			if want == 200 && p == "/" {
				want = 404 // no embedded web assets in this test
			}
			if rec.Code != want {
				t.Errorf("GET %s from %s = %d, want %d", p, c.remote, rec.Code, want)
			}
		}
	}
}

func TestRequestLogOmitsQuery(t *testing.T) {
	var buf bytes.Buffer
	app := NewApp(testLogger(&buf), BuildInfo{}, nil, nil)
	do(t, app.Handler(), http.MethodGet, "/healthz?token=secret", nil)
	out := buf.String()
	if !strings.Contains(out, "path=/healthz") || !strings.Contains(out, "status=200") || !strings.Contains(out, "duration=") {
		t.Errorf("log missing fields: %q", out)
	}
	if strings.Contains(out, "secret") {
		t.Errorf("log contains query data: %q", out)
	}
}

func TestServeGracefulShutdown(t *testing.T) {
	app := NewApp(testLogger(nil), BuildInfo{}, nil, nil)
	app.readyDrainDelay = 300 * time.Millisecond
	started := make(chan struct{})
	release := make(chan struct{})
	mux := http.NewServeMux()
	mux.Handle("/", app.Handler())
	mux.HandleFunc("/slow", func(w http.ResponseWriter, _ *http.Request) {
		close(started)
		<-release
		_, _ = io.WriteString(w, "done")
	})

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	base := "http://" + ln.Addr().String()
	ctx, cancel := context.WithCancel(context.Background())
	serveErr := make(chan error, 1)
	go func() { serveErr <- app.Serve(ctx, ln, mux) }()

	waitReady(t, base)

	slowResp := make(chan string, 1)
	go func() {
		resp, err := testClient.Get(base + "/slow")
		if err != nil {
			slowResp <- "error: " + err.Error()
			return
		}
		defer func() { _ = resp.Body.Close() }()
		b, _ := io.ReadAll(resp.Body)
		slowResp <- string(b)
	}()
	<-started

	cancel()
	deadline := time.Now().Add(2 * time.Second)
	for app.Ready() {
		if time.Now().After(deadline) {
			t.Fatal("app still ready after cancel")
		}
		time.Sleep(5 * time.Millisecond)
	}
	// During the drain delay the listener still accepts connections, so an
	// external checker observes 503 before the server stops.
	resp, err := testClient.Get(base + "/readyz")
	if err != nil {
		t.Fatalf("GET /readyz during drain delay: %v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("GET /readyz during drain delay = %d, want 503", resp.StatusCode)
	}

	// Hold the request until Shutdown closes the listener, so that it drains.
	for {
		conn, err := net.DialTimeout("tcp", ln.Addr().String(), time.Second)
		if errors.Is(err, syscall.ECONNREFUSED) {
			break
		}
		if err == nil {
			_ = conn.Close()
		}
		if time.Now().After(deadline) {
			t.Fatal("listener still open after the drain delay")
		}
		time.Sleep(5 * time.Millisecond)
	}
	select {
	case err := <-serveErr:
		t.Fatalf("Serve returned before in-flight request finished: %v", err)
	case <-time.After(100 * time.Millisecond):
	}

	close(release)
	if got := <-slowResp; got != "done" {
		t.Errorf("in-flight response = %q", got)
	}
	select {
	case err := <-serveErr:
		if err != nil {
			t.Errorf("Serve = %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Serve did not return")
	}
}

func TestServeReadyDrainInterval(t *testing.T) {
	const delay = 300 * time.Millisecond
	app := NewApp(testLogger(nil), BuildInfo{}, nil, nil)
	app.readyDrainDelay = delay

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	base := "http://" + ln.Addr().String()
	ctx, cancel := context.WithCancel(context.Background())
	serveErr := make(chan error, 1)
	go func() { serveErr <- app.Serve(ctx, ln, app.Handler()) }()
	waitReady(t, base)

	cancelled := time.Now()
	cancel()

	// Poll over the network: 503 must be observable before the listener closes.
	saw503 := false
	for time.Since(cancelled) < 5*time.Second {
		resp, err := testClient.Get(base + "/readyz")
		if err != nil {
			break // listener closed
		}
		_ = resp.Body.Close()
		if resp.StatusCode == http.StatusServiceUnavailable {
			saw503 = true
		}
		time.Sleep(20 * time.Millisecond)
	}
	if !saw503 {
		t.Fatal("never observed 503 from /readyz before shutdown")
	}

	select {
	case err := <-serveErr:
		if err != nil {
			t.Errorf("Serve = %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Serve did not return")
	}
	if elapsed := time.Since(cancelled); elapsed < delay {
		t.Errorf("Serve returned after %v, before the %v drain delay", elapsed, delay)
	}
}

func TestReadyDrainDelayFitsShutdownBudget(t *testing.T) {
	if defaultReadyDrainDelay <= 0 || defaultReadyDrainDelay > shutdownTimeout/2 {
		t.Fatalf("defaultReadyDrainDelay = %v, want within (0, %v]", defaultReadyDrainDelay, shutdownTimeout/2)
	}
	if got := NewApp(testLogger(nil), BuildInfo{}, nil, nil).readyDrainDelay; got != defaultReadyDrainDelay {
		t.Errorf("NewApp readyDrainDelay = %v, want %v", got, defaultReadyDrainDelay)
	}
}

// testClient disables keep-alives so the transport never leaves an unused,
// speculatively dialed connection open; http.Server.Shutdown waits up to five
// seconds for such connections, which would make shutdown tests flaky.
var testClient = &http.Client{
	Transport: &http.Transport{DisableKeepAlives: true},
	Timeout:   5 * time.Second,
}

func waitReady(t *testing.T, base string) {
	t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for {
		resp, err := testClient.Get(base + "/readyz")
		if err == nil {
			_ = resp.Body.Close()
			if resp.StatusCode == 200 {
				return
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("server not ready: %v", err)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestRunFailsWhenPortInUse(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	err = run(ctx, Config{ListenAddr: ln.Addr().String()}, testLogger(nil))
	if err == nil || !strings.Contains(err.Error(), "bind") {
		t.Fatalf("run = %v, want bind error", err)
	}
}

func TestRunServesAndStops(t *testing.T) {
	// Reserve a free port, then release it for run to bind.
	probe, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := probe.Addr().String()
	if err := probe.Close(); err != nil {
		t.Fatal(err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- run(ctx, Config{ListenAddr: addr}, testLogger(nil)) }()
	waitReady(t, "http://"+addr)

	if err := healthcheck(context.Background(), addr); err != nil {
		t.Errorf("healthcheck = %v", err)
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Errorf("run = %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return")
	}
}
