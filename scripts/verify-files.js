const fs = require("fs");
["index.html", "app.html", "styles.css", "app.js", "auth.js", "api/config.js", "supabase/schema.sql"].forEach((file) => {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
});
console.log("Required application files present.");
