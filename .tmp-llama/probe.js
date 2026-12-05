const { app, net } = require("electron");
const fs = require("fs");
const path = require("path");

const out = path.join(__dirname, "probe-out");
const dest = path.join(out, "llama.zip");

function downloadTo(url, destPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const existing = fs.existsSync(destPath) ? fs.statSync(destPath).size : 0;
    const headers = existing > 0 ? { Range: `bytes=${existing}-` } : {};
    const req = net.request({ url, headers });
    let written = existing;
    const file = fs.createWriteStream(destPath, { flags: existing > 0 ? "a" : "w" });
    req.on("response", (resp) => {
      console.log("status", resp.statusCode, "loc", resp.headers.location, "len", resp.headers["content-length"]);
      resp.on("data", (c) => { written += c.length; file.write(c); });
      resp.on("end", () => file.end(() => { console.log("wrote", written); resolve(destPath); }));
      resp.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

function unzip(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    const { execFile } = require("child_process");
    execFile("powershell", ["-NoProfile", "-Command",
      `Expand-Archive -Path '${zipPath}' -DestinationPath '${destDir}' -Force`],
      { timeout: 120000 },
      (err, stdout, stderr) => {
        console.log("exec err:", err && err.message, "| stdout:", stdout, "| stderr:", stderr);
        err ? reject(err) : resolve();
      });
  });
}

app.whenReady().then(async () => {
  try {
    await downloadTo("https://github.com/ggml-org/llama.cpp/releases/download/b13004/llama-b13004-bin-win-cpu-x64.zip", dest);
    console.log("zip size on disk", fs.statSync(dest).size);
    await unzip(dest, path.join(out, "llama"));
    console.log("files after extract:", fs.readdirSync(path.join(out, "llama")).length);
  } catch (e) {
    console.log("FAILED", e.message);
  }
  app.quit();
});
