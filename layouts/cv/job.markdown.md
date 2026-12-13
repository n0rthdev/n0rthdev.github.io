{{- /* Markdown copy of one position. */ -}}
# {{ .Params.jobTitle }}

- {{ .Params.company }}, {{ .Params.location }}
- {{ replace .Params.duration "-" "–" }}
- URL: {{ .Permalink }}

{{ .RawContent | strings.TrimSpace }}
