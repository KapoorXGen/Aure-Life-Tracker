import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

await import("dotenv/config");
const { default: app } = await import("./app.js");

const port = Number(process.env.PORT) || 5000;

app.listen(port, () => {
  console.log(`Aure API server is listening on port ${port}.`);
});
