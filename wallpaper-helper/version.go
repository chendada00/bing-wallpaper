package main

import (
	_ "embed"
	"strings"
)

//go:embed VERSION
var embeddedVersion string

// releaseVersion is injected by build.sh via -X main.releaseVersion=<APP_VERSION>.
// It must stay a plain string literal so the linker can override it.
var releaseVersion = ""

// helperVersionString returns the version reported by bingwp://detect:
// the injected release version when available, otherwise the embedded VERSION.
func helperVersionString() string {
	if releaseVersion != "" {
		return releaseVersion
	}
	return strings.TrimSpace(embeddedVersion)
}
