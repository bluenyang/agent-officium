//go:build embedweb

package main

import (
	"net/http"
	"testing"
)

// Runs only with `go test -tags embedweb`, after dist/ has been populated.
func TestEmbeddedWebAssets(t *testing.T) {
	web, err := webAssets()
	if err != nil {
		t.Fatalf("webAssets = %v", err)
	}
	app := NewApp(testLogger(nil), BuildInfo{}, nil, web)
	rec := do(t, app.Handler(), http.MethodGet, "/", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET / = %d", rec.Code)
	}
}
