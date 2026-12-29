// Signs release builds with signing/engaveedu.jks, or with the shared test key when that folder is missing, so anyone can build.
// Lives here because `expo prebuild` rewrites the android folder.
const { withAppBuildGradle } = require('expo/config-plugins');
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (g.includes('signing.properties')) return c;
    const add = `signingConfigs {
        release {
            def p = new Properties(); def dir = new File(rootDir.parentFile, 'signing'); def f = new File(dir, 'signing.properties')
            if (f.exists()) {
                f.withInputStream { p.load(it) }
                storeFile new File(dir, p.storeFile); storePassword p.storePassword; keyAlias p.keyAlias; keyPassword p.keyPassword
            } else {
                logger.warn('No signing folder: using the shared test key. This APK cannot update an official EngaVeedu, and Google sign-in will not work in it.')
                storeFile file('debug.keystore'); storePassword 'android'; keyAlias 'androiddebugkey'; keyPassword 'android'
            }
        }`;
    g = g.replace('signingConfigs {', add);
    const at = g.indexOf('release {', g.indexOf('buildTypes {'));
    g =
      g.slice(0, at) +
      g.slice(at).replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release');
    c.modResults.contents = g;
    return c;
  });
