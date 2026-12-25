//go:build !embedweb

package main

import "io/fs"

// webAssets returns nil in development builds: the web UI is served by Vite,
// so the server builds and tests without a prior web build.
func webAssets() (fs.FS, error) { return nil, nil }
