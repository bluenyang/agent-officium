package main

import (
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"time"
)

// healthcheckTimeout bounds a single healthcheck request.
const healthcheckTimeout = 3 * time.Second

// readyzURL derives the local /readyz URL from the configured listen address.
// Wildcard hosts are mapped to the matching loopback address.
func readyzURL(listenAddr string) (string, error) {
	host, port, err := net.SplitHostPort(listenAddr)
	if err != nil {
		return "", err
	}
	if port == "0" {
		return "", fmt.Errorf("cannot healthcheck an ephemeral port")
	}
	switch host {
	case "", "0.0.0.0":
		host = "127.0.0.1"
	case "::":
		host = "::1"
	}
	u := url.URL{Scheme: "http", Host: net.JoinHostPort(host, port), Path: "/readyz"}
	return u.String(), nil
}

// healthcheck queries the local /readyz endpoint and returns nil only for 200.
func healthcheck(ctx context.Context, listenAddr string) error {
	target, err := readyzURL(listenAddr)
	if err != nil {
		return fmt.Errorf("invalid LISTEN_ADDR %q: %w", listenAddr, err)
	}
	ctx, cancel := context.WithTimeout(ctx, healthcheckTimeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return err
	}
	// Never route the local probe through a proxy from the environment.
	client := &http.Client{Transport: &http.Transport{Proxy: nil}}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%s returned %d", target, resp.StatusCode)
	}
	return nil
}
