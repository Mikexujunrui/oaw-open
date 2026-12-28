import {client} from '../sdk/javascript/client.mjs'

// Without an explicitly supplied origin this example sends nothing.
const origin = process.argv[2]
if (!origin) {
  console.log('Usage: node examples/read.mjs <https-origin>')
} else {
  const request = client(origin)
  const {version, networkApi, fileProtocol} = await request('/api/compatibility')
  console.log(JSON.stringify({version, networkApi, fileProtocol}))
}
