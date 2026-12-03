// SPDX-License-Identifier: GPL-3.0-only
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { deflateSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'assets/icon-pixels.json');
const output = path.join(root, 'assets/icon.png');

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, checksum]);
}

function renderIcon(matrix) {
  const { width, height, palette, rows } = matrix;
  assert.equal(width, 64);
  assert.equal(height, 64);
  assert.equal(rows.length, height);
  const keys = Object.keys(palette);
  assert.ok(keys.every(key => /^[A-Z]$/.test(key)));
  const colors = keys.map(key => palette[key].hex.toUpperCase());
  assert.ok(colors.every(hex => /^#[0-9A-F]{6}([0-9A-F]{2})?$/.test(hex)));
  const rgba = colors.map(hex => Buffer.from(hex.length === 7 ? hex.slice(1) + 'FF' : hex.slice(1), 'hex'));
  assert.equal(new Set(rgba.map(color => color.toString('hex'))).size, keys.length, 'Duplicate palette colors');
  assert.ok(rows.every(row => typeof row === 'string' && row.length === width && [...row].every(key => keys.includes(key))), 'Invalid pixel rows');
  const scale = 4;
  const size = width * scale;
  const stride = 1 + size; // PNG filter 0 followed by palette indices.
  const raw = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      raw[y * stride + 1 + x] = keys.indexOf(rows[Math.floor(y / scale)][Math.floor(x / scale)]);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 3; // Indexed color.
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('PLTE', Buffer.concat(rgba.map(color => color.subarray(0, 3)))),
    chunk('tRNS', Buffer.from(rgba.map(color => color[3]))),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

if (require.main === module) {
  const png = renderIcon(JSON.parse(fs.readFileSync(source, 'utf8')));
  if (process.argv.includes('--check')) {
    assert.deepEqual(fs.readFileSync(output), png, 'Icon differs from its source; run npm run generate:icon');
  } else {
    fs.writeFileSync(output, png);
  }
}

module.exports = { renderIcon };
