// Signs release builds with signing/engaveedu.jks. Lives here because `expo prebuild` rewrites the android folder.
const { withAppBuildGradle } = require('expo/config-plugins');
module.exports = (config) => withAppBuildGradle(config, (c) => {
  let g = c.modResults.contents;
  if (g.includes('signing.properties')) return c;
  const add = `signingConfigs {
        release {
            def p = new Properties(); def dir = new File(rootDir.parentFile, 'signing'); def f = new File(dir, 'signing.properties')
            if (!f.exists()) throw new GradleException('signing/signing.properties is missing. A build without it could not update the installed app.')
            f.withInputStream { p.load(it) }
            storeFile new File(dir, p.storeFile); storePassword p.storePassword; keyAlias p.keyAlias; keyPassword p.keyPassword
        }`;
  g = g.replace('signingConfigs {', add);
  const at = g.indexOf('release {', g.indexOf('buildTypes {'));
  g = g.slice(0, at) + g.slice(at).replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release');
  c.modResults.contents = g; return c;
});
