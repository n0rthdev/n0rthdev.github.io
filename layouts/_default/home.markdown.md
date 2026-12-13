{{- /* Markdown copy of the home page (index.md): the same texts as home.html, from the same front matter. */ -}}
{{- $p := .Params -}}
{{- $b := site.Params.business -}}
# {{ $p.name }}, {{ $p.role }}

> {{ .Description }}

- URL: {{ .Permalink }}
- Sprache: {{ .Site.Language.Label }}

{{ $p.intro }}
{{ with $b.booking }}
[{{ $p.contact.bookingLabel }}]({{ . }})
{{ end }}

{{ $p.experience }}

## {{ $p.fit.title }}
{{ range $p.fit.items }}
- **{{ .lead }}** {{ .text }}
{{- end }}

## {{ $p.contact.title }}

{{ $p.contact.text }}

{{ with $b.booking }}- {{ $p.contact.bookingLabel }}: {{ . }}
{{ end -}}
- E-Mail: [{{ $b.email }}](mailto:{{ $b.email }})


## {{ $p.imprint.title }}
{{ range $p.imprint.rows }}
- {{ .label }}: {{ .value }}
{{- end }}
{{ range $p.imprint.notes }}
{{ . }}
{{ end -}}
