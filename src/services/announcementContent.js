const allowedTags = new Set(['a', 'b', 'blockquote', 'br', 'div', 'em', 'figcaption', 'figure', 'h2', 'h3', 'i', 'img', 'li', 'ol', 'p', 's', 'span', 'strong', 'u', 'ul'])
const blockedTags = new Set(['iframe', 'object', 'embed', 'script', 'style', 'svg', 'math', 'video', 'audio', 'form', 'input'])

const safeLink = value => {
  try {
    const url = new URL(value, window.location.origin)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? value : ''
  } catch {
    return ''
  }
}

const safeImage = value => /^https?:\/\//i.test(value) || /^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(value)

const cleanNode = node => {
  if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.nodeValue || '')
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const tag = node.tagName.toLowerCase()
  if (blockedTags.has(tag)) return null
  if (!allowedTags.has(tag)) {
    const fragment = document.createDocumentFragment()
    node.childNodes.forEach(child => {
      const cleaned = cleanNode(child)
      if (cleaned) fragment.append(cleaned)
    })
    return fragment
  }

  const element = document.createElement(tag)
  if (tag === 'a') {
    const href = safeLink(node.getAttribute('href') || '')
    if (href) {
      element.setAttribute('href', href)
      element.setAttribute('target', '_blank')
      element.setAttribute('rel', 'noopener noreferrer')
    }
  }
  if (tag === 'img') {
    const src = node.getAttribute('src') || ''
    if (!safeImage(src)) return null
    element.setAttribute('src', src)
    element.setAttribute('alt', (node.getAttribute('alt') || 'Gambar pengumuman').slice(0, 180))
    element.setAttribute('loading', 'lazy')
  }
  node.childNodes.forEach(child => {
    const cleaned = cleanNode(child)
    if (cleaned) element.append(cleaned)
  })
  return element
}

export const sanitizeAnnouncementHtml = content => {
  const source = String(content || '')
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return ''
  const hasMarkup = /<\/?[a-z][\s\S]*>/i.test(source)
  const parser = new DOMParser()
  const parsed = parser.parseFromString(hasMarkup ? source : '<p></p>', 'text/html')
  if (!hasMarkup) parsed.body.firstElementChild.textContent = source
  const fragment = document.createDocumentFragment()
  parsed.body.childNodes.forEach(node => {
    const cleaned = cleanNode(node)
    if (cleaned) fragment.append(cleaned)
  })
  const container = document.createElement('div')
  container.append(fragment)
  return container.innerHTML
}
