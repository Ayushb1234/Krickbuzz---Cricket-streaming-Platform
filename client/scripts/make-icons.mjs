import fs from "node:fs";
import { PNG } from "pngjs";

const directory = new URL(
  "../public/",
  import.meta.url
);

fs.mkdirSync(directory, {
  recursive: true,
});

for (const size of [192, 512]) {
  const png = new PNG({
    width: size,
    height: size,
  });

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / size;
      const dy = (y - size / 2) / size;

      const radius =
        Math.sqrt(dx * dx + dy * dy);

      let color = [10, 24, 28];

      // Green cricket ball.
      if (radius < 0.31) {
        color = [22, 163, 74];

        if (Math.abs(dx + dy) < 0.023) {
          color = [240, 253, 244];
        }
      }

      const index =
        (y * size + x) * 4;

      png.data[index] = color[0];
      png.data[index + 1] = color[1];
      png.data[index + 2] = color[2];
      png.data[index + 3] = 255;
    }
  }

  const file = new URL(
    `icon-${size}.png`,
    directory
  );

  fs.writeFileSync(
    file,
    PNG.sync.write(png)
  );

  console.log(
    `Generated icon-${size}.png`
  );
}
