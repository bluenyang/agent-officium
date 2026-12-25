package main

import (
	"net/netip"
	"testing"
)

func lookupFrom(m map[string]string) func(string) (string, bool) {
	return func(k string) (string, bool) {
		v, ok := m[k]
		return v, ok
	}
}

func TestLoadConfigDefaults(t *testing.T) {
	cfg, err := loadConfig(lookupFrom(nil))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ListenAddr != "127.0.0.1:8080" {
		t.Errorf("ListenAddr = %q", cfg.ListenAddr)
	}
	if len(cfg.AllowedPrefixes) != 0 {
		t.Errorf("AllowedPrefixes = %v, want none", cfg.AllowedPrefixes)
	}
}

func TestLoadConfigValues(t *testing.T) {
	cfg, err := loadConfig(lookupFrom(map[string]string{
		"LISTEN_ADDR":  "0.0.0.0:9090",
		"ALLOWED_CIDR": "10.0.0.0/8, 192.168.1.7, ::ffff:172.16.0.0/108, fd00::/8",
	}))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ListenAddr != "0.0.0.0:9090" {
		t.Errorf("ListenAddr = %q", cfg.ListenAddr)
	}
	want := []netip.Prefix{
		netip.MustParsePrefix("10.0.0.0/8"),
		netip.MustParsePrefix("192.168.1.7/32"),
		netip.MustParsePrefix("172.16.0.0/12"),
		netip.MustParsePrefix("fd00::/8"),
	}
	if len(cfg.AllowedPrefixes) != len(want) {
		t.Fatalf("AllowedPrefixes = %v, want %v", cfg.AllowedPrefixes, want)
	}
	for i := range want {
		if cfg.AllowedPrefixes[i] != want[i] {
			t.Errorf("prefix %d = %v, want %v", i, cfg.AllowedPrefixes[i], want[i])
		}
	}
}

func TestLoadConfigErrors(t *testing.T) {
	cases := map[string]map[string]string{
		"missing port":   {"LISTEN_ADDR": "127.0.0.1"},
		"bad port":       {"LISTEN_ADDR": "127.0.0.1:http"},
		"port too large": {"LISTEN_ADDR": "127.0.0.1:70000"},
		"hostname":       {"LISTEN_ADDR": "example.com:8080"},
		"bad cidr":       {"ALLOWED_CIDR": "10.0.0.0/33"},
		"garbage cidr":   {"ALLOWED_CIDR": "not-an-ip"},
		"only commas":    {"ALLOWED_CIDR": " , "},
		"zoned address":  {"ALLOWED_CIDR": "fe80::1%eth0"},
		"zoned prefix":   {"ALLOWED_CIDR": "fe80::%eth0/64"},
		"zone in list":   {"ALLOWED_CIDR": "10.0.0.0/8,fe80::1%1"},
	}
	for name, env := range cases {
		t.Run(name, func(t *testing.T) {
			if _, err := loadConfig(lookupFrom(env)); err == nil {
				t.Fatal("expected error")
			}
		})
	}
}
