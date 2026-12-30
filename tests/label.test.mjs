// Label: association and peer/group disabled styles.
import { style } from "./lib/dom.mjs";

export default {
  "clicking the label toggles its checkbox / focuses its input": async ({ page, assert }) => {
    await page.click('label[for="l-terms"]');
    assert.equal(await page.eval(() => document.getElementById("l-terms").checked), true);
    await page.click('label[for="l-email"]');
    assert.equal(await page.eval(() => document.activeElement.id), "l-email");
  },

  "peer-disabled and group-data-[disabled=true] dim the label": async ({ page, assert }) => {
    assert.equal(await style(page, 'label[for="l-dis"]', "opacity"), "0.5");
    assert.equal(await style(page, 'label[for="l-gdis"]', "opacity"), "0.5");
    assert.equal(await style(page, 'label[for="l-terms"]', "opacity"), "1");
  },
};
