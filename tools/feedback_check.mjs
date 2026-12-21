// The feedback email (public/core/feedback.js, #1707): subject, body and the encoded mailto: link. `node tools/feedback_check.mjs`
import assert from 'node:assert/strict'
import { feedbackMail, browserName } from '../public/core/feedback.js'

const f = feedbackMail({ version: '1a2b3c4', os: 'Chrome 131 on macOS', language: 'en-US' })
assert.match(feedbackMail({ os: 'Chrome 131 on Android 14', device: 'Pixel 8' }).text, /System: Chrome 131 on Android 14\nDevice: Pixel 8\n/)
assert.equal(f.subject, 'Vancouver in code feedback (Web 1a2b3c4)')
const u = new URL(f.url)
assert.equal(u.protocol + u.pathname, 'mailto:support@borodutch.com')
assert.equal(u.searchParams.get('subject'), f.subject)
assert.equal(u.searchParams.get('body'), '\r\n\r\n--\r\nApp: Vancouver in code Web 1a2b3c4\r\nSystem: Chrome 131 on macOS\r\nLanguage: en-US\r\n')
assert.match(f.url, /subject=Vancouver%20in%20code%20feedback%20%28Web%201a2b3c4%29&body=%0D%0A%0D%0A--%0D%0AApp%3A/)
assert.equal(f.text, 'To: support@borodutch.com\nSubject: Vancouver in code feedback (Web 1a2b3c4)\n\nApp: Vancouver in code Web 1a2b3c4\nSystem: Chrome 131 on macOS\nLanguage: en-US\n')
// no build known (a local run): no version, no empty line
const g = feedbackMail({ language: 'fr-CA' })
assert.equal(g.subject, 'Vancouver in code feedback (Web)')
assert.equal(new URL(g.url).searchParams.get('body'), '\r\n\r\n--\r\nApp: Vancouver in code Web\r\nLanguage: fr-CA\r\n')
const os = (...a) => browserName(...a).os
assert.equal(os('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'), 'Safari 18 on iOS 18.1')
assert.equal(os('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1'), 'Chrome 131 on iOS 18.1')
assert.equal(os('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', null, 5), 'Safari 18 on iPadOS 18')
assert.equal(os('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', { platformVersion: '15.1.0' }), 'Chrome 131 on macOS 15.1')
assert.equal(os('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', { platformVersion: '15.0.0' }), 'Chrome 131 on Windows 11')
assert.deepEqual(browserName('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', { platformVersion: '14.0.0', model: 'Pixel 8' }), { os: 'Chrome 131 on Android 14', device: 'Pixel 8' })
assert.equal(os('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'Firefox 133 on Linux')
assert.equal(os('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'), 'Safari 26 on iOS 26.1')
assert.equal(os('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.122 Mobile/15E148 Safari/604.1'), 'Chrome 140 on iOS 18.6+')
console.log('feedback ok')
