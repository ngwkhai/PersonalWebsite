// The CV layout. It keeps the look of the previous one-page CV (a TopCV
// export that only existed as a scanned image): Times-style type, upper-case
// headings over a black rule, a fixed date column, grey separators between
// entries. The language files next to this one hold the content.
//
// Every line box is collapsed onto its baseline (top-edge and bottom-edge
// "baseline"), so each gap below is a baseline-to-baseline distance.

#let rule-color = luma(229)
#let date-width = 48.6mm
#let inset = 1mm

/// Measured on the original, then tightened to fit an Experience section on
/// the same page.
#let gap = (
  line: 3.38mm, // within a paragraph
  row: 4.2mm, // between separate rows of one entry
  heading-rule: 1.6mm, // heading baseline to its rule
  rule-first: 4.3mm, // rule to the first baseline of the section
  after-sep: 6.6mm, // separator to the next heading
  after-text: 7.6mm, // last line of a paragraph to the next heading
  row-sep: 2.3mm, // table row baseline to its separator
  sep-row: 3.8mm, // separator to the next table row
  sep-entry: 3.6mm, // separator to the next entry's title
)

/// Font Awesome Free glyphs (CC BY 4.0). The box has no height, so an icon
/// never pushes its line down.
#let icon-width = (phone: 512, envelope: 512, link: 640, globe: 512, "location-dot": 384)
#let icon(name, size: 3.3mm) = box(
  width: size * icon-width.at(name) / 512,
  height: 0pt,
  place(bottom + left, dy: 0.5mm, image("icons/" + name + ".svg", height: size)),
)

/// `max-pages` fails the build instead of letting a one-page CV quietly
/// spill onto a second page.
///
/// `footer` is set on every page of a multi-page CV, under a page number.
#let cv(name: "", contacts: (), lang: "en", max-pages: none, footer: none, body) = {
  set document(title: name + " — CV", author: name)
  // The top margin is what a continued page starts below; the first page's
  // name sits at the same height as on the original.
  set page(
    paper: "a4",
    margin: (x: 5.25mm, top: 8mm, bottom: if footer == none { 5mm } else { 11mm }),
    footer: if footer != none {
      context align(center, text(size: 7.5pt, fill: luma(110), [#footer · #counter(page).display("1 / 1", both: true)]))
    },
    footer-descent: 4mm,
  )
  set text(
    // Tinos (SIL OFL, bundled in fonts/) has Times New Roman's metrics and
    // full Vietnamese coverage, so every machine sets the same lines.
    font: "Tinos",
    size: 8.8pt,
    lang: lang,
    top-edge: "baseline",
    bottom-edge: "baseline",
  )
  set par(leading: gap.line, spacing: 0pt)
  set block(spacing: 0pt)
  // The original's bold face set about 5% narrower than Times New Roman Bold.
  show strong: set text(size: 0.95em)

  v(0.9mm)
  align(center, text(size: 15.6pt, weight: "bold", name))

  v(7.6mm)
  align(center, contacts
    .map(c => icon(c.icon) + h(2mm) + if "href" in c { link(c.href, c.text) } else { c.text })
    .join(h(3mm)))

  v(1.3mm)
  body

  if max-pages != none {
    context {
      let pages = counter(page).final().first()
      if pages > max-pages {
        panic("the CV runs to " + str(pages) + " pages; the limit is " + str(max-pages))
      }
    }
  }
}

/// `after` is what the heading follows: "sep" for a separator, "text" for a
/// paragraph, "header" for the contact line.
///
/// The heading is sticky, so on a long CV it never ends a page alone.
#let section(title, after: "sep") = {
  v(if after == "header" { 6.6mm } else if after == "text" { gap.after-text } else { gap.after-sep })
  block(sticky: true, {
    pad(left: inset, text(size: 10.2pt, weight: "bold", upper(title)))
    v(gap.heading-rule)
    line(length: 100%, stroke: 0.8pt)
  })
}

#let separator() = line(length: 100%, stroke: 0.6pt + rule-color)

/// A free paragraph directly under a heading.
#let paragraph(body) = {
  v(gap.rule-first)
  pad(x: inset, body)
}

#let dates(start, end) = if end == none { start } else [#start#h(2.4mm)-#h(2.4mm)#end]

/// A line with something in the date column. A long left side may run up to
/// the column rather than wrap.
#let dated(body, start: none, end: none) = pad(x: inset, block(width: 100%, {
  body
  if start != none { place(top + left, dx: 100% - date-width + inset, dates(start, end)) }
}))

/// Lines of text, one claim to a line, set at paragraph spacing.
#let lines(items) = pad(x: inset, items.join(linebreak()))

/// Claims that may run longer than a line, so each needs a marker to show
/// where it starts.
#let bullets(items) = pad(x: inset, list(
  marker: [•],
  indent: 0pt,
  body-indent: 1.8mm,
  spacing: gap.line,
  ..items,
))

/// Plain text from the website's data, with `code` spans set as code.
#let md(text) = {
  let parts = text.split("`")
  for (index, part) in parts.enumerate() {
    if calc.odd(index) { raw(part) } else { part }
  }
}

/// A titled entry: `rows` are separate blocks, each a row apart.
/// One block, so a long CV never splits an entry across two pages.
#let entry(title, start: none, end: none, rows: (), first: gap.row, lead: gap.rule-first) = block(breakable: false, {
  v(lead)
  dated(title, start: start, end: end)
  for (index, row) in rows.enumerate() {
    v(if index == 0 { first } else { gap.row })
    row
  }
  v(gap.row-sep + 0.8mm)
  separator()
})

/// An employer with one or more roles, newest first. Each role is
/// (title, start, end, lines). Dates go on the employer when there is one
/// role and on each role when there are several, never on both.
#let employer(name, start: none, end: none, roles: (), lead: gap.sep-entry, marked: false) = entry(
  strong(name),
  start: start,
  end: end,
  lead: lead,
  first: if start != none { gap.line + 0.6mm } else { gap.row },
  rows: roles.map(role => {
    dated(emph(role.title), start: role.start, end: role.end)
    v(gap.line)
    if marked { bullets(role.lines) } else { lines(role.lines) }
  }),
)

/// One line of a two-column table (Honors, Skills), with its separator.
#let table-row(label, value, columns: (1fr, date-width - inset), first: false) = block(breakable: false, {
  v(if first { gap.rule-first } else { gap.sep-row })
  pad(x: inset, grid(columns: columns, label, value))
  v(gap.row-sep)
  separator()
})

#let skill-row(label, items, first: false) = table-row(strong(label), items, columns: (38mm, 1fr), first: first)

/// A project: title, role and link on one line, then one claim to a line,
/// then the stack.
#let project(title, role: none, url: none, start: none, end: none, items: (), technologies: none, label: "Technologies:", lead: gap.sep-entry) = {
  let heading = {
    strong(title)
    if role != none [ — #emph(role)]
    if url != none { h(2mm); link(url, "(" + url.replace(regex("^https?://"), "") + ")") }
  }
  entry(
    heading,
    start: start,
    end: end,
    lead: lead,
    first: gap.line + 0.6mm,
    rows: (lines(items + if technologies != none { (strong(label) + [ ] + technologies,) } else { () }),),
  )
}
