// The contact line, shared by every CV. Phone and email are deliberately not
// on the website (see content/cv.ts); they appear only in the PDFs.
#let contacts(lang) = (
  (icon: "phone", text: "+84 37838454", href: "tel:+8437838454"),
  (icon: "envelope", text: "nguyendinhkhaiqt2005@gmail.com", href: "mailto:nguyendinhkhaiqt2005@gmail.com"),
  (icon: "globe", text: "ngwkhai.com", href: "https://ngwkhai.com/" + lang),
  (icon: "link", text: "github.com/ngwkhai", href: "https://github.com/ngwkhai"),
  (icon: "location-dot", text: if lang == "vi" { "Hà Nội, Việt Nam" } else { "Hanoi, Vietnam" }),
)
