//go:build embedweb

package main

import (
	"embed"
	"io/fs"
)

// distFS holds the built web assets copied into apps/server/dist/ by the
// release build before running `go build -tags embedweb`.
//
//go:embed all:dist
var distFS embed.FS

// webAssets returns the embedded web assets rooted at dist/.
func webAssets() (fs.FS, error) {
	sub, err := fs.Sub(distFS, "dist")
	if err != nil {
		return nil, err
	}
	if _, err := fs.Stat(sub, "index.html"); err != nil {
		return nil, err
	}
	return sub, nil
}
