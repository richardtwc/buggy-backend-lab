import app from "./app.js";

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`Buggy CRUD API listening on http://localhost:${port}`);
  console.log(`Try: curl http://localhost:${port}/api/repos`);
});
