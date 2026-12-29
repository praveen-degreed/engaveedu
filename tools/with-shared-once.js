// A file sent to the app is opened once. When Android restarts an app it had closed in the background, it hands over the old
// "send" message again, so without this the same rows would be offered a second time.
const { withMainActivity } = require('expo/config-plugins');
module.exports = (config) =>
  withMainActivity(config, (c) => {
    const s = c.modResults.contents;
    if (s.includes('ACTION_SEND')) return c;
    const start = 'override fun onCreate(savedInstanceState: Bundle?) {';
    if (!s.includes(start)) throw new Error('with-shared-once: onCreate was not found in MainActivity');
    c.modResults.contents = s.replace(
      start,
      `${start}
    val old = savedInstanceState != null || (intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    if (old && intent.action == android.content.Intent.ACTION_SEND) intent = android.content.Intent(android.content.Intent.ACTION_MAIN)`,
    );
    return c;
  });
