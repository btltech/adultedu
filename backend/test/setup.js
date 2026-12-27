// Runs before the tests (see .mocharc.json).
import Test from 'supertest/lib/test.js'

// The test client opens the app on "any free port" of every address, then calls it on 127.0.0.1.
// A program that listens on 127.0.0.1 alone can already hold that port, and it answers instead,
// so a test fails now and then. Calling the app on ::1 avoids those programs.
const serverAddress = Test.prototype.serverAddress
Test.prototype.serverAddress = function ownAddress(app, path) {
    const url = serverAddress.call(this, app, path)
    return (this._server || app).address().family === 'IPv6' ? url.replace('//127.0.0.1:', '//[::1]:') : url
}
