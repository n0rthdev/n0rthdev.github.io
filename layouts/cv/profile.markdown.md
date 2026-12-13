{{- /* Markdown copy of the CV page: the same texts as profile.html, from the same front matter. */ -}}
{{- $p := .Params -}}
{{- $jobs := (site.GetPage "/cv/experience").RegularPages.ByDate.Reverse -}}
{{- $education := sort (site.GetPage "/cv/education").RegularPages "Params.year" "desc" -}}
# {{ $p.headline }}

> {{ .Description }}

- URL: {{ .Permalink }}
- Language: English (the CV is written in English)
- {{ $p.label }}
{{ range $p.facts }}- {{ .label }}: {{ .value }}
{{ end }}
{{ range $p.intro }}{{ . }}

{{ end }}
## Experience
{{ range $jobs }}
- {{ replace .Params.duration "-" "–" }}: {{ .Params.jobTitle }}, {{ .Params.company }} ({{ .Params.location }}): {{ with .OutputFormats.Get "markdown" }}{{ .Permalink }}{{ end }}
{{- end }}

## Education
{{ range $education }}
- {{ replace .Params.year "-" "–" }}: {{ .Params.degree }}, {{ .Params.university }}
{{- end }}

## Profiles
{{ range $p.links }}
- {{ .name }}: {{ .url }}
{{- end }}
