// Android-сборка: статический экспорт Next → cap sync → gradlew assembleRelease (подпись локальным ключом) → dist/android/Aurum-<версия>.apk.
// Флаги: --skip-web (не пересобирать out/), --debug (assembleDebug без подписи). Инструменты: JAVA_HOME/ANDROID_HOME или то, что поставил scripts/native/install-android-toolchain.ps1.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";

const root = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const android = join(root, "android");
const args = new Set(process.argv.slice(2));
const win = process.platform === "win32";
const local = process.env.LOCALAPPDATA ?? join(process.env.HOME ?? "", ".local");
const JAVA_HOME = process.env.JAVA_HOME || join(local, "Aurum", "toolchain", "jdk-21");
const ANDROID_HOME = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(local, "Android", "Sdk");
const env = { ...process.env, JAVA_HOME, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME, PATH: `${join(JAVA_HOME, "bin")}${win ? ";" : ":"}${process.env.PATH}` };
const run = (cmd, cmdArgs, opts = {}) => {
  const r = spawnSync(cmd, cmdArgs, { stdio: "inherit", shell: win, env, ...opts });
  if (r.status !== 0) { console.error(`✗ ${cmd} ${cmdArgs.join(" ")} → ${r.status}`); process.exit(r.status ?? 1); }
};

if (!existsSync(join(JAVA_HOME, "bin", win ? "java.exe" : "java"))) { console.error(`Нет JDK в ${JAVA_HOME} — запусти npm run toolchain:android или задай JAVA_HOME`); process.exit(1); }
if (!existsSync(join(ANDROID_HOME, "platforms"))) { console.error(`Нет Android SDK в ${ANDROID_HOME} — запусти npm run toolchain:android или задай ANDROID_HOME`); process.exit(1); }
writeFileSync(join(android, "local.properties"), `sdk.dir=${ANDROID_HOME.replace(/\\/g, "\\\\")}\n`);

if (!args.has("--skip-web")) { console.log("▶ next build (static export)"); run(win ? "npm.cmd" : "npm", ["run", "build:native"], { cwd: root }); }
if (!existsSync(join(root, "out", "today.html"))) { console.error("нет out/today.html — экспорт не собрался"); process.exit(1); }

// версия из package.json → versionName / versionCode (major*10000 + minor*100 + patch)
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const [maj, min, pat] = version.split(".").map(Number);
const gradlePath = join(android, "app", "build.gradle");
const gradle = readFileSync(gradlePath, "utf8").replace(/versionCode \d+/, `versionCode ${maj * 10000 + min * 100 + pat}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
writeFileSync(gradlePath, gradle);

console.log("▶ cap sync android");
run(win ? "npx.cmd" : "npx", ["cap", "sync", "android"], { cwd: root });

const debug = args.has("--debug");
if (!debug) {
  // локальный ключ подписи: создаётся один раз, лежит в android/keystore (в .gitignore). Потеряешь — обновление поверх старой установки не встанет.
  const ksDir = join(android, "keystore"); mkdirSync(ksDir, { recursive: true });
  const props = join(ksDir, "keystore.properties"); const jks = join(ksDir, "aurum-release.jks");
  if (!existsSync(props) || !existsSync(jks)) {
    const pass = randomBytes(18).toString("base64url");
    console.log("▶ keytool: новый ключ подписи (android/keystore/aurum-release.jks)");
    run(join(JAVA_HOME, "bin", win ? "keytool.exe" : "keytool"), ["-genkeypair", "-v", "-keystore", jks, "-alias", "aurum", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-storepass", pass, "-keypass", pass, "-dname", "CN=Aurum, O=kazumasatovich, C=RU"], { shell: false }); // без shell: иначе Windows режет -dname по пробелам
    writeFileSync(props, `storeFile=keystore/aurum-release.jks\nstorePassword=${pass}\nkeyAlias=aurum\nkeyPassword=${pass}\n`);
  }
}

const task = debug ? "assembleDebug" : "assembleRelease";
console.log(`▶ gradlew ${task}`);
// Локальный Gradle из тулчейна (npm run toolchain:android) — без скачивания wrapper-дистрибутива на медленной сети; иначе wrapper
const localGradle = join(local, "Aurum", "toolchain", "gradle", "bin", win ? "gradle.bat" : "gradle");
const gradleBin = process.env.GRADLE_HOME ? join(process.env.GRADLE_HOME, "bin", win ? "gradle.bat" : "gradle") : existsSync(localGradle) ? localGradle : join(android, win ? "gradlew.bat" : "gradlew");
run(gradleBin, [task, "--no-daemon", "-q"], { cwd: android });

const apk = join(android, "app", "build", "outputs", "apk", debug ? "debug" : "release", debug ? "app-debug.apk" : "app-release.apk");
if (!existsSync(apk)) { console.error(`нет ${apk}`); process.exit(1); }
const outDir = join(root, "dist", "android"); mkdirSync(outDir, { recursive: true });
const target = join(outDir, `Aurum-${version}${debug ? "-debug" : ""}.apk`);
copyFileSync(apk, target);
console.log(`✓ ${target}`);
