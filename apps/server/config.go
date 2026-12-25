package main

import (
	"fmt"
	"net"
	"net/netip"
	"strconv"
	"strings"
)

// defaultListenAddr is the bind address used when LISTEN_ADDR is unset.
const defaultListenAddr = "127.0.0.1:8080"

// Config holds the runtime settings read from the environment.
type Config struct {
	// ListenAddr is the TCP address the HTTP server binds to (host:port).
	ListenAddr string
	// AllowedPrefixes restricts every request to these peer address ranges.
	// An empty slice allows all peers.
	AllowedPrefixes []netip.Prefix
}

// loadConfig reads and validates the configuration using the given lookup
// function (normally os.LookupEnv).
func loadConfig(lookup func(string) (string, bool)) (Config, error) {
	cfg := Config{ListenAddr: defaultListenAddr}

	if v, ok := lookup("LISTEN_ADDR"); ok && strings.TrimSpace(v) != "" {
		cfg.ListenAddr = strings.TrimSpace(v)
	}
	if err := validateListenAddr(cfg.ListenAddr); err != nil {
		return Config{}, fmt.Errorf("invalid LISTEN_ADDR %q: %w", cfg.ListenAddr, err)
	}

	if v, ok := lookup("ALLOWED_CIDR"); ok && strings.TrimSpace(v) != "" {
		prefixes, err := parseAllowedCIDR(v)
		if err != nil {
			return Config{}, fmt.Errorf("invalid ALLOWED_CIDR: %w", err)
		}
		cfg.AllowedPrefixes = prefixes
	}

	return cfg, nil
}

// validateListenAddr checks that addr is host:port with a numeric port.
// Port 0 is accepted so tests can request an ephemeral port.
func validateListenAddr(addr string) error {
	host, port, err := net.SplitHostPort(addr)
	if err != nil {
		return err
	}
	n, err := strconv.Atoi(port)
	if err != nil || n < 0 || n > 65535 {
		return fmt.Errorf("port %q must be a number between 0 and 65535", port)
	}
	if host != "" {
		if _, err := netip.ParseAddr(host); err != nil && host != "localhost" {
			return fmt.Errorf("host %q must be an IP address or localhost", host)
		}
	}
	return nil
}

// parseAllowedCIDR parses a comma-separated list of CIDR prefixes.
// A bare IP address is treated as a single-host prefix.
func parseAllowedCIDR(raw string) ([]netip.Prefix, error) {
	var prefixes []netip.Prefix
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		var p netip.Prefix
		if strings.Contains(part, "/") {
			parsed, err := netip.ParsePrefix(part)
			if err != nil {
				return nil, fmt.Errorf("%q: %w", part, err)
			}
			p = parsed
		} else {
			addr, err := netip.ParseAddr(part)
			if err != nil {
				return nil, fmt.Errorf("%q: %w", part, err)
			}
			if addr.Zone() != "" {
				// Peer matching strips zones, so a zoned entry would silently
				// allow the address on every interface.
				return nil, fmt.Errorf("%q: IPv6 zone identifiers are not supported", part)
			}
			p = netip.PrefixFrom(addr, addr.BitLen())
		}
		if p.Addr().Is4In6() {
			// Normalize ::ffff:a.b.c.d/N so it matches unmapped IPv4 peers.
			bits := p.Bits() - 96
			if bits < 0 {
				return nil, fmt.Errorf("%q: IPv4-mapped prefix is too wide", part)
			}
			p = netip.PrefixFrom(p.Addr().Unmap(), bits)
		}
		prefixes = append(prefixes, p.Masked())
	}
	if len(prefixes) == 0 {
		return nil, fmt.Errorf("no prefixes in %q", raw)
	}
	return prefixes, nil
}
