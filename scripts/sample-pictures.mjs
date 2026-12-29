// Where the sample's pictures are served (T53): the dev loop gives the site this address, and the
// browser tests' global setup listens on it. Beside the web port, so the two agree without a word.
export const samplePicturesUrl = (webPort) => `http://127.0.0.1:${Number(webPort) + 90}`;
