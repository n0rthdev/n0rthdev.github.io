{{- /*
  Markdown representation of one page. Used by the per-page index.md AND by
  /llms-full.txt, so both always carry exactly the content of the HTML page
  (same text, no extras -> no cloaking).
  Call: partial "llms/page.md" (dict "p" . "full" false)
  full=true (llms-full.txt) uses .RawContent, because .RenderShortcodes only works
  while a page renders itself -> landing pages should not rely on shortcodes.
*/ -}}
{{- $p := .p -}}
{{- $isDE := eq $p.Lang "de" -}}
# {{ $p.Params.hero.headline | default $p.Params.heading | default $p.Title }}

{{ with $p.Description }}> {{ . }}

{{ end -}}
- URL: {{ $p.Permalink }}
- {{ cond $isDE "Sprache" "Language" }}: {{ $p.Site.Language.Label }}{{ range $p.Translations }} ({{ cond $isDE "auch auf" "also in" }} {{ .Site.Language.Label }}: {{ with .OutputFormats.Get "markdown" }}{{ .Permalink }}{{ end }}){{ end }}
{{- if not $p.Lastmod.IsZero }}
- {{ cond $isDE "Zuletzt aktualisiert" "Last updated" }}: {{ $p.Lastmod.Format "2006-01-02" }}
{{- end }}
- {{ cond $isDE "Anbieter" "Provider" }}: {{ site.Params.business.person.name }}, {{ site.Params.business.name }} ({{ site.Params.business.city }}, {{ site.Params.business.country }})
{{ with $p.Params.hero.subline }}
{{ . }}
{{ end }}
{{- with $p.Params.summary }}
## {{ cond $isDE "Kurz gesagt" "In short" }}

{{ . }}
{{ end }}
{{- with $p.Params.facts }}
## {{ cond $isDE "Auf einen Blick" "At a glance" }}
{{ range . }}
- {{ . }}
{{- end }}
{{ end }}
{{ if .full }}{{ $p.RawContent | strings.TrimSpace }}{{ else }}{{ $p.RenderShortcodes | strings.TrimSpace }}{{ end }}
{{ with $p.Params.faq }}
## {{ cond $isDE "Häufige Fragen" "Frequently asked questions" }}
{{ range . }}
### {{ .q }}

{{ .a }}
{{ end }}
{{- end }}
{{- with $p.Params.cta }}
## {{ .headline | default (cond $isDE "Kontakt" "Contact") }}

{{ with .text }}{{ . }} {{ end }}[{{ .label }}]({{ .url | absLangURL }})
{{ end }}
{{- $related := where (where (site.GetPage "/leistungen").RegularPages "Params.type" "landing") "RelPermalink" "ne" $p.RelPermalink }}
{{- with $related }}
## {{ i18n "s_related" }}
{{ range .ByWeight }}
- [{{ .Params.shortTitle | default .Title }}]({{ .Permalink }}): {{ .Params.card.text }}
{{- end }}
{{ end }}
