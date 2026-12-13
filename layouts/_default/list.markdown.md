{{ partial "llms/page.md" (dict "p" . "full" false) }}
{{- with .RegularPages }}
## {{ cond (eq $.Lang "de") "Seiten in diesem Bereich" "Pages in this section" }}
{{ range . }}{{ if ne .Params.llms false }}
- [{{ .Title }}]({{ with .OutputFormats.Get "markdown" }}{{ .Permalink }}{{ end }}){{ with .Description }}: {{ . }}{{ end }}
{{- end }}{{ end }}
{{ end }}
