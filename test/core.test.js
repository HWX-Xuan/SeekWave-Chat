import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { parseBackup, uniqueChats } from '../src/history.js'
import { request, delta } from '../src/model.js'
const data = (x) => strToU8(JSON.stringify(x))
const c = {
  title: '测试',
  current_message_id: 2,
  messages: [
    { id: 1, parent_id: null, role: 'USER', fragments: [{ type: 'REQUEST', content: '问题' }] },
    {
      id: 2,
      parent_id: 1,
      role: 'ASSISTANT',
      fragments: [
        { type: 'THINK', content: '推理' },
        { type: 'RESPONSE', content: '回答' },
      ],
    },
    { id: 3, parent_id: 1, role: 'ASSISTANT', fragments: [{ type: 'RESPONSE', content: '别的分支' }] },
  ],
}
test('DeepSeek v3 ZIP active branch, fallback and skipped', () => {
  const zip = zipSync({
    'manifest.json': data({ export_format_version: 3 }),
    'chat_sessions/a.json': data(c),
    'chat_sessions/b.json': data({ ...c, current_message_id: null }),
    'chat_sessions/c.json': strToU8('invalid'),
  })
  const { chats, skipped } = parseBackup(zip)
  assert.equal(chats[0].messages[1].reason, '推理')
  assert.equal(chats[0].messages[1].content, '回答')
  assert.equal(chats[1].messages[1].content, '别的分支')
  assert.equal(skipped, 1)
})
test('ChatGPT mapping, classic DeepSeek, dedup, backup roundtrip', () => {
  const { chats } = parseBackup(
    data([
      {
        mapping: {
          a: { parent: null, message: null },
          b: { parent: 'a', message: { author: { role: 'user' }, content: { parts: ['Hello'] } } },
          c: {
            parent: 'b',
            message: {
              role: 'assistant',
              content: { fragments: [{ type: 'RESPONSE', content: 'Hi' }] },
            },
          },
        },
        current_node: 'c',
      },
    ]),
  )
  assert.deepEqual(
    chats[0].messages.map((m) => m.content),
    ['Hello', 'Hi'],
  )
  assert.equal(uniqueChats(chats, parseBackup(data({ conversations: chats })).chats).length, 0)
})
test('reject cycles and unreadable content', () => {
  assert.throws(() => parseBackup(data({ messages: [{ id: 1, parent_id: 1 }] })))
  assert.throws(() => parseBackup(data({})))
})
test('SSE handles keepalive, content, reasoning, errors and done', () => {
  assert.equal(delta(':keepalive'), undefined)
  assert.equal(delta('data: {"choices":[{"delta":{"content":"字"}}]}').content, '字')
  assert.equal(delta('data: {"choices":[{"delta":{"reasoning_content":"想"}}]}').reason, '想')
  assert.throws(() => delta('data: {"error":{}}'))
  assert.equal(delta('data: [DONE]').done, true)
})
test('official model, vision, reasoning excluded from next turn', () => {
  const rows = parseBackup(data(c)).chats[0].messages
  const req = request(
    [...rows, { role: 'user', content: '?', image: 'data:image/jpeg;base64,AAAA' }],
    true,
    true,
  )
  assert.equal(req.model, 'deepseek-flash')
  assert.equal(req.messages.at(-1).content[0].type, 'image_url')
  assert.ok(!JSON.stringify(req.messages).includes('推理'))
  assert.equal(req.thinking.type, 'enabled')
  assert.equal(request(rows, false, false).messages.length, 2)
})
