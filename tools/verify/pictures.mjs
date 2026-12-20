// Reads what the screen really shows.
const MIN_CONTRAST = 4.5;
const MAX_WEAK_SHARE = 0.01;

/** Mean brightness, 0 to 255, of a part of the screen. */
export async function brightness(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let sum = 0;
    for (let index = 0; index < pixels.length; index += 4) sum += (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3;
    return sum / (pixels.length / 4);
  }, shot);
}

/** Share of a part of the screen that is clearly red. */
export async function redShare(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    let red = 0;
    for (let index = 0; index < pixels.length; index += 4) if (pixels[index] > 90 && pixels[index] > 2 * pixels[index + 1] && pixels[index] > 1.4 * pixels[index + 2]) red += 1;
    return red / (pixels.length / 4);
  }, shot);
}

/** Hides the copy, then compares its colour with the wall pixels behind every line. */
export async function weakCopy(page, selector) {
  const blocks = await page.evaluate((query) =>
    [...document.querySelectorAll(query)].filter((element) => element.offsetParent && getComputedStyle(element).visibility !== 'hidden').map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return { text: element.textContent.slice(0, 20), color: getComputedStyle(element).color, lines: [...range.getClientRects()].filter(({ top, bottom, width, height }) => width >= 1 && height >= 1 && top >= 0 && bottom <= window.innerHeight).map(({ x, y, width, height }) => ({ x, y, width, height })) };
    }), selector);
  const veil = await page.addStyleTag({ content: `:is(${selector}) { color: transparent !important; transition: none !important }` });
  const shot = (await page.screenshot()).toString('base64');
  await veil.evaluate((element) => element.remove());
  return page.evaluate(async ({ blocks, shot, minimum, maxShare }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${shot}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true });
    const channel = (value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
    const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    return blocks.map(({ text, color, lines }) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const ink = luminance(context.getImageData(0, 0, 1, 1).data);
      context.drawImage(image, 0, 0);
      let [bad, total] = [0, 0];
      for (const { x, y, width, height } of lines) {
        const { data } = context.getImageData(x, y, width, height);
        for (let index = 0; index < data.length; index += 16) {
          const wall = luminance([data[index], data[index + 1], data[index + 2]]);
          total += 1;
          if ((Math.max(ink, wall) + 0.05) / (Math.min(ink, wall) + 0.05) < minimum) bad += 1;
        }
      }
      return { text, share: total ? bad / total : 0 };
    }).filter(({ share }) => share > maxShare).map(({ text, share }) => `"${text}" ${Math.round(share * 100)}%`);
  }, { blocks, shot, minimum: MIN_CONTRAST, maxShare: MAX_WEAK_SHARE });
}

/** Where the bright rims of the glasses sit on screen, which tells how the head is held. */
export async function findGlasses(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    let [x, y, count] = [0, 0, 0];
    for (let index = 0; index < pixels.length; index += 4) {
      // the lenses are the only large area on the face that is nearly black
      if (pixels[index] + pixels[index + 1] + pixels[index + 2] > 75) continue;
      x += (index / 4) % image.width;
      y += Math.floor(index / 4 / image.width);
      count += 1;
    }
    return { x: x / count, y: y / count };
  }, shot);
}
