// The full CV: everything the website says, laid out in the one-page CV's
// style. Nothing here is written by hand. The content comes from
// cv/data/<lang>.json, which `pnpm cv` exports from content/cv.ts,
// content/achievements.ts and the project frontmatter.
#import "template.typ": *
#import "contacts.typ": contacts

#let labels = (
  en: (
    summary: "Summary",
    work: "Experience",
    research: "Research",
    education: "Education",
    projects: "Projects",
    skills: "Skills",
    honors: "Honors & Awards",
    leadership: "Leadership",
    technologies: "Technologies:",
    results: "Key results:",
    demo: "Live demo",
    repo: "Source",
    paper: "Paper",
    page: "Case study",
    programming: "Programming",
    languages: "Languages",
    spoken: "Vietnamese: Native, English: Professional",
  ),
  vi: (
    summary: "Tóm tắt",
    work: "Kinh nghiệm",
    research: "Nghiên cứu",
    education: "Học vấn",
    projects: "Dự án",
    skills: "Kỹ năng",
    honors: "Giải thưởng & Thành tích",
    leadership: "Hoạt động & Lãnh đạo",
    technologies: "Công nghệ:",
    results: "Kết quả chính:",
    demo: "Bản chạy thật",
    repo: "Mã nguồn",
    paper: "Bài báo",
    page: "Chi tiết",
    programming: "Lập trình",
    languages: "Ngôn ngữ",
    spoken: "Tiếng Việt: Bản ngữ, Tiếng Anh: Thành thạo",
  ),
)

/// A URL as it reads on paper: no scheme, no trailing slash.
#let bare(url) = url.replace(regex("^https?://(www\.)?"), "").trim("/", at: end)

#let employers(items) = for (index, item) in items.enumerate() {
  employer(
    item.organisation,
    start: item.start,
    end: item.end,
    lead: if index == 0 { gap.rule-first } else { gap.sep-entry },
    marked: true,
    roles: item.roles.map(role => (
      title: role.title,
      start: role.start,
      end: role.end,
      lines: role.lines.map(md),
    )),
  )
}

#let full-cv(data, lang) = {
  let l = labels.at(lang)
  show: cv.with(lang: lang, name: data.name, contacts: contacts(lang), footer: data.name + " — CV")

  section(l.summary, after: "header")
  paragraph(data.bio)

  section(l.education, after: "text")
  for (index, item) in data.education.enumerate() {
    entry(
      strong(item.organisation),
      start: item.start,
      end: item.end,
      first: gap.line + 0.6mm,
      lead: if index == 0 { gap.rule-first } else { gap.sep-entry },
      rows: (lines((item.degree + h(4mm) + item.detail.join(h(4mm)),)),),
    )
  }

  section(l.work)
  employers(data.work)

  if data.research.len() > 0 {
    section(l.research)
    employers(data.research)
  }

  section(l.projects)
  for (index, p) in data.projects.enumerate() {
    let links = (
      if p.demo != none { (l.demo, p.demo) },
      if p.repo != none { (l.repo, p.repo) },
      if p.paper != none { (l.paper, p.paper) },
      (l.page, p.page),
    ).filter(x => x != none)
    let results = p.metrics.map(m => {
      [#m.label #strong(m.value)]
      if m.note != none [ (#m.note)]
    })
    entry(
      strong(p.title),
      start: p.year,
      first: gap.line + 0.6mm,
      lead: if index == 0 { gap.rule-first } else { gap.sep-entry },
      rows: ({
        pad(x: inset, emph(md(p.role)))
        v(gap.line)
        pad(x: inset, md(p.summary))
        v(gap.line)
        pad(x: inset, links
          .map(((label, url)) => [#label: #link(url, if label == l.paper { "PDF" } else { bare(url) })])
          .join([ #h(0.6mm)·#h(0.6mm) ]))
        v(gap.line)
        bullets(p.points.map(md))
        v(gap.line)
        lines((
          ..if results.len() > 0 { (strong(l.results) + [ ] + results.join([ · ]),) },
          strong(l.technologies) + [ ] + p.stack.join(", ") + [.],
        ))
      },),
    )
  }

  section(l.skills)
  skill-row(l.programming, [Python, C/C++, Java, SQL, TypeScript], first: true)
  for group in data.skills { skill-row(group.label, group.items.join(", ")) }
  skill-row(l.languages, l.spoken)

  section(l.honors)
  for (index, item) in data.achievements.enumerate() {
    // The hackathon's issuer is already in its title.
    let title = if item.title.contains(item.issuer) { item.title } else { item.title + ", " + item.issuer }
    table-row(title, item.date, first: index == 0)
  }

  if data.leadership.len() > 0 {
    section(l.leadership)
    employers(data.leadership)
  }
}
