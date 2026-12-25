// Command server runs the Agent Officium HTTP server.
//
// Usage:
//
//	server               run the HTTP server
//	server healthcheck   exit 0 if the local /readyz reports ready
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"os"
	"os/signal"
	"syscall"
)

// Set at build time with -ldflags "-X main.version=... -X main.commit=...".
var (
	version = "dev"
	commit  = "local"
)

func main() {
	os.Exit(realMain(os.Args[1:], os.Stderr))
}

func realMain(args []string, stderr io.Writer) int {
	logger := slog.New(slog.NewTextHandler(stderr, nil))

	cfg, err := loadConfig(os.LookupEnv)
	if err != nil {
		logger.Error("configuration error", slog.String("error", err.Error()))
		return 2
	}

	switch {
	case len(args) == 0:
	case len(args) == 1 && args[0] == "healthcheck":
		if err := healthcheck(context.Background(), cfg.ListenAddr); err != nil {
			_, _ = fmt.Fprintf(stderr, "healthcheck failed: %v\n", err)
			return 1
		}
		return 0
	default:
		_, _ = fmt.Fprintln(stderr, "usage: server [healthcheck]")
		return 2
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, cfg, logger); err != nil {
		logger.Error("server failed", slog.String("error", err.Error()))
		return 1
	}
	return 0
}

// run binds the listener and serves until ctx is cancelled.
func run(ctx context.Context, cfg Config, logger *slog.Logger) error {
	web, err := webAssets()
	if err != nil {
		return fmt.Errorf("load embedded web assets: %w", err)
	}

	ln, err := net.Listen("tcp", cfg.ListenAddr)
	if err != nil {
		return fmt.Errorf("bind %s: %w", cfg.ListenAddr, err)
	}

	app := NewApp(logger, BuildInfo{Version: version, Commit: commit}, cfg.AllowedPrefixes, web)
	logger.Info("starting",
		slog.String("version", version),
		slog.String("commit", commit),
		slog.Bool("embedded_web", web != nil),
		slog.Int("allowed_prefixes", len(cfg.AllowedPrefixes)),
	)
	if err := app.Serve(ctx, ln, app.Handler()); err != nil && !errors.Is(err, context.Canceled) {
		return err
	}
	return nil
}
