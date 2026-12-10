import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "../../web");
const viteRoot = path.resolve(__dirname, "..");
const srcRoot = path.join(viteRoot, "src");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyDir(src, dest) {
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

function convertImageTags(content) {
  return content.replace(/<Image\b([^>]*?)\/>/gs, (_m, attrs) => {
    const fill = /\bfill\b/.test(attrs);
    let next = attrs
      .replace(/\bfill\b/g, "")
      .replace(/\bpriority\b/g, "")
      .replace(/\bquality=\{[^}]+\}/g, "")
      .replace(/\bsizes="[^"]*"/g, "");
    if (fill) {
      const cm = next.match(/className="([^"]*)"/);
      const merged = cm
        ? `className="absolute inset-0 w-full h-full ${cm[1].trim()}"`
        : `className="absolute inset-0 w-full h-full"`;
      next = cm ? next.replace(/className="[^"]*"/, merged) : `${next} ${merged}`;
    }
    next = next.replace(/\s+/g, " ").trim();
    return `<img ${next} />`;
  });
}

function transformTsx(content) {
  let out = content;
  out = out.replace(/^"use client";\s*/m, "");
  out = out.replace(/^'use client';\s*/m, "");

  out = out.replace(
    /import\s+Link\s+from\s+["']next\/link["'];?\s*/g,
    'import { Link } from "react-router-dom";\n',
  );
  out = out.replace(
    /import\s+Image\s+from\s+["']next\/image["'];?\s*/g,
    "",
  );
  out = out.replace(
    /import\s+\{\s*useRouter\s*,\s*useSearchParams\s*\}\s+from\s+["']next\/navigation["'];?\s*/g,
    'import { useNavigate, useSearchParams } from "react-router-dom";\n',
  );
  out = out.replace(
    /import\s+\{\s*useSearchParams\s*,\s*useRouter\s*\}\s+from\s+["']next\/navigation["'];?\s*/g,
    'import { useNavigate, useSearchParams } from "react-router-dom";\n',
  );
  out = out.replace(
    /import\s+\{\s*useRouter\s*\}\s+from\s+["']next\/navigation["'];?\s*/g,
    'import { useNavigate } from "react-router-dom";\n',
  );
  out = out.replace(
    /import\s+\{\s*useParams\s*,\s*useRouter\s*\}\s+from\s+["']next\/navigation["'];?\s*/g,
    'import { useParams, useNavigate } from "react-router-dom";\n',
  );
  out = out.replace(
    /import\s+\{\s*useParams\s*\}\s+from\s+["']next\/navigation["'];?\s*/g,
    'import { useParams } from "react-router-dom";\n',
  );

  out = out.replace(/\bconst router = useRouter\(\);/g, "const navigate = useNavigate();");
  out = out.replace(/\brouter\.push\(/g, "navigate(");
  out = out.replace(/\brouter\.replace\(/g, "navigate(");

  // navigate("/x") from replace -> add replace: true for former router.replace
  // handled below for known patterns

  out = out.replace(/(<Link\b[^>]*?)\bhref=/g, "$1to=");
  out = out.replace(
    /process\.env\.NEXT_PUBLIC_API_URL/g,
    "import.meta.env.VITE_API_URL",
  );

  out = convertImageTags(out);

  return out;
}

function transformPageContent(content, fileRel) {
  let out = transformTsx(content);

  out = out.replace(/import\s+\{\s*use\s*\}\s+from\s+["']react["'];?\s*/g, "");
  out = out.replace(/import\s+\{\s*use,\s*/g, "import { ");
  out = out.replace(
    /export default function \w+\(\{\s*params,\s*\}: \{\s*params: Promise<[^>]+>;\s*\}\)\s*\{[\s\S]*?const \{([^}]+)\} = use\(params\);/m,
    (match, destructured) => {
      const inner = match.replace(/use\(params\)/, "useParams() as Record<string, string>");
      return inner.replace(/\{\s*params,\s*\}: \{\s*params: Promise<[^>]+>;\s*\}/, "");
    },
  );

  if (fileRel.includes("chapter") && fileRel.includes("[id]")) {
    out = out.replace(
      /navigate\(\s*([\s\S]*?),\s*\)/g,
      "navigate($1, { replace: true })",
    );
  }

  if (fileRel.includes("dashboard")) {
    out = out.replace(
      /navigate\("\/login"\);(\s*return;)/,
      'navigate("/login", { replace: true });$1',
    );
  }

  return out;
}

function writeTransformed(fromFile, toFile, kind) {
  const raw = fs.readFileSync(fromFile, "utf8");
  const rel = path.relative(webRoot, fromFile);
  const content = kind === "page" ? transformPageContent(raw, rel) : transformTsx(raw);
  ensureDir(path.dirname(toFile));
  fs.writeFileSync(toFile, content, "utf8");
}

// public + styles
copyDir(path.join(webRoot, "public"), path.join(viteRoot, "public"));
ensureDir(path.join(srcRoot, "styles"));
fs.copyFileSync(
  path.join(webRoot, "app", "globals.css"),
  path.join(srcRoot, "styles", "globals.css"),
);

// components
const compSrc = path.join(webRoot, "components");
const compDest = path.join(srcRoot, "components");
copyDir(compSrc, compDest);
function walkTransform(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTransform(p);
    else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
      const raw = fs.readFileSync(p, "utf8");
      fs.writeFileSync(p, transformTsx(raw), "utf8");
    }
  }
}
walkTransform(compDest);

const pageMap = [
  ["app/page.tsx", "pages/HomePage.tsx"],
  ["app/login/page.tsx", "pages/LoginPage.tsx"],
  ["app/register/page.tsx", "pages/RegisterPage.tsx"],
  ["app/dashboard/page.tsx", "pages/DashboardPage.tsx"],
  ["app/japanese/page.tsx", "pages/JapanesePage.tsx"],
  ["app/japanese/nihongo-mori/page.tsx", "pages/NihongoMoriPage.tsx"],
  ["app/japanese/nihongo-mori/jlpt-n1/page.tsx", "pages/JlptN1Page.tsx"],
  ["app/japanese/nihongo-mori/jlpt-n2/page.tsx", "pages/JlptN2Page.tsx"],
  ["app/japanese/nihongo-mori/jlpt-n3/page.tsx", "pages/JlptN3Page.tsx"],
  [
    "app/japanese/nihongo-mori/jlpt-n1/[courseSlug]/page.tsx",
    "pages/JlptN1CoursePage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n2/[courseSlug]/page.tsx",
    "pages/JlptN2CoursePage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n3/[courseSlug]/page.tsx",
    "pages/JlptN3CoursePage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n1/[courseSlug]/lesson/[lessonId]/page.tsx",
    "pages/JlptN1LessonPage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n2/[courseSlug]/lesson/[lessonId]/page.tsx",
    "pages/JlptN2LessonPage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n3/[courseSlug]/lesson/[lessonId]/page.tsx",
    "pages/JlptN3LessonPage.tsx",
  ],
  [
    "app/japanese/nihongo-mori/jlpt-n1/chapter/[id]/page.tsx",
    "pages/LegacyChapterRedirectPage.tsx",
  ],
];

for (const [fromRel, toRel] of pageMap) {
  writeTransformed(
    path.join(webRoot, fromRel),
    path.join(srcRoot, toRel),
    "page",
  );
}

console.log("Migration complete:", pageMap.length, "pages,", "components copied.");