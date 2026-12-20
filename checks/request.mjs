import { Readable } from 'node:stream'

// Exercise the actual HTTP listener without opening a network socket.
export function request(server, path, method, headers, body) {
  return new Promise((resolve) => {
    const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), {
      method,
      headers: { host: 'localhost', ...headers },
      url: path,
      socket: { remoteAddress: '127.0.0.1' },
    })
    const result = { headers: {}, status: 200 }
    server.emit('request', req, {
      setHeader(name, value) {
        result.headers[name.toLowerCase()] = value
      },
      writeHead(status, headers) {
        result.status = status
        Object.assign(result.headers, headers)
      },
      end(body) {
        resolve({ ...result, body })
      },
    })
  })
}
