package main

import (
	"bytes"
	"context"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestReadyzURL(t *testing.T) {
	cases := map[string]string{
		"127.0.0.1:8080": "http://127.0.0.1:8080/readyz",
		"0.0.0.0:8080":   "http://127.0.0.1:8080/readyz",
		":9000":          "http://127.0.0.1:9000/readyz",
		"[::]:8080":      "http://[::1]:8080/readyz",
		"[::1]:8080":     "http://[::1]:8080/readyz",
		"10.0.0.5:8080":  "http://10.0.0.5:8080/readyz",
		"localhost:8080": "http://localhost:8080/readyz",
	}
	for in, want := range cases {
		got, err := readyzURL(in)
		if err != nil || got != want {
			t.Errorf("readyzURL(%q) = %q, %v; want %q", in, got, err, want)
		}
	}
	for _, in := range []string{"nope", "127.0.0.1:0"} {
		if _, err := readyzURL(in); err == nil {
			t.Errorf("readyzURL(%q) succeeded, want error", in)
		}
	}
}

func TestHealthcheck(t *testing.T) {
	app := NewApp(testLogger(nil), BuildInfo{}, nil, nil)
	srv := httptest.NewServer(app.Handler())
	defer srv.Close()
	addr := strings.TrimPrefix(srv.URL, "http://")

	if err := healthcheck(context.Background(), addr); err == nil {
		t.Error("healthcheck succeeded while not ready")
	}
	app.SetReady(true)
	if err := healthcheck(context.Background(), addr); err != nil {
		t.Errorf("healthcheck = %v", err)
	}
}

func TestHealthcheckIgnoresProxyEnv(t *testing.T) {
	t.Setenv("HTTP_PROXY", "http://127.0.0.1:1")
	t.Setenv("http_proxy", "http://127.0.0.1:1")
	t.Setenv("NO_PROXY", "")
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()
	if err := healthcheck(context.Background(), strings.TrimPrefix(srv.URL, "http://")); err != nil {
		t.Errorf("healthcheck = %v", err)
	}
}

func TestHealthcheckConnectionRefused(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := ln.Addr().String()
	if err := ln.Close(); err != nil {
		t.Fatal(err)
	}
	if err := healthcheck(context.Background(), addr); err == nil {
		t.Error("healthcheck succeeded with nothing listening")
	}
}

func TestRealMainSubcommands(t *testing.T) {
	t.Setenv("LISTEN_ADDR", "127.0.0.1:8080")
	var buf bytes.Buffer
	if code := realMain([]string{"unknown"}, &buf); code != 2 {
		t.Errorf("unknown subcommand exit = %d, want 2", code)
	}

	t.Setenv("LISTEN_ADDR", "bad")
	buf.Reset()
	if code := realMain(nil, &buf); code != 2 || !strings.Contains(buf.String(), "LISTEN_ADDR") {
		t.Errorf("bad config exit = %d, output %q", code, buf.String())
	}

	app := NewApp(testLogger(nil), BuildInfo{}, nil, nil)
	app.SetReady(true)
	srv := httptest.NewServer(app.Handler())
	defer srv.Close()
	t.Setenv("LISTEN_ADDR", strings.TrimPrefix(srv.URL, "http://"))
	if code := realMain([]string{"healthcheck"}, &buf); code != 0 {
		t.Errorf("healthcheck exit = %d, output %q", code, buf.String())
	}
	app.SetReady(false)
	if code := realMain([]string{"healthcheck"}, &buf); code != 1 {
		t.Errorf("healthcheck not ready exit = %d", code)
	}
}
