{{- /* Markdown copy of the list of positions. */ -}}
# {{ .Title }}

> {{ .Description }}

- URL: {{ .Permalink }}

{{ .RawContent | strings.TrimSpace }}
{{ range .RegularPages.ByDate.Reverse }}
- {{ replace .Params.duration "-" "–" }}: [{{ .Params.jobTitle }}, {{ .Params.company }}]({{ with .OutputFormats.Get "markdown" }}{{ .Permalink }}{{ end }}) ({{ .Params.location }})
{{- end }}
