# Portfolio

One huge dropdown of projects, one frame of images that scrolls sideways.
The menu is built from the folders inside `work/`.

## Adding a project

1. Make a folder named after the project. The folder name is what appears in the dropdown.
2. Put the images in it, named with numbers in the order you want: `01.jpg`, `02.jpg`, `03.jpg`.
3. On GitHub, open the `work` folder, choose **Add file > Upload files**, drag the folder in and commit.

The site rebuilds itself and updates in a minute or two.

```
work/
  01_First Project/     shows as "First Project", first in the menu
    01.jpg
    02.jpg
  02_Second Project/
    1.jpg
    2.jpg
  Something Else/       no number prefix: sorted alphabetically after the numbered ones
```

- **Menu order:** start the folder name with a number and an underscore (`01_`). The prefix is hidden.
  Only number-plus-underscore counts, so names like `360 Films` or `2024 Showreel` keep their numbers.
- **Image order:** by number. `2.jpg` comes before `10.jpg` whether or not you pad with zeros.
- **Text:** drop a Markdown file (`.md`) into the folder and it becomes a text slide in the frame.
  It takes its place by number like an image, so `00.md` opens the project and `04.md` sits
  between `03.jpg` and `05.jpg`. A folder containing only a text file becomes a text page
  in the menu, which is how you make an About page.
- **Formats:** JPG, PNG, WebP, GIF, AVIF, SVG.
- **Size:** export around 2400px on the long edge. GitHub's browser upload takes up to
  100 files at a time and 25 MiB per file.
- **Removing a project:** delete its folder on GitHub. The three sample folders can go once yours are in.
- **Linking to a project:** each one has its own address, for example `.../#first-project`.

## Writing a text file

Headings are set in bold tracked capitals like the menu. Body text keeps the case you type.

```
# Project title

A paragraph of description. A blank line starts a new paragraph.

**Client** Name
**Year** 2026

- A bullet point
- Another

[A link](https://example.com)
```

Supported: `#` headings, paragraphs, line breaks, `**bold**`, `*italic*`, links, bullet and
numbered lists, `>` quotes and `---` for a short rule. Long text scrolls inside the frame.

## First-time setup on GitHub Pages

1. Create a new **public** repository on GitHub.
2. In the repository go to **Settings > Pages**. Under "Build and deployment" set **Source** to **GitHub Actions**.
3. Upload everything in this folder to the repository, including the hidden `.github` folder.
   On a Mac press **Cmd + Shift + .** in Finder to show hidden files, select everything
   inside this folder, and drag it onto the repository's upload page. Commit.
4. Open the **Actions** tab and wait for the run to go green. The site is then live at
   `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

If the `.github` folder did not upload, create the file by hand: **Add file > Create new file**,
name it `.github/workflows/deploy.yml`, and paste in the contents of that file from this folder.

## Changing things

- **Browser tab title:** edit `<title>Portfolio</title>` near the top of `index.html`.
- **Files:** `index.html` is the whole site. `build.js` reads the `work` folder and writes
  `manifest.js` and `manifest.json`, which is the list the page loads. GitHub runs it for you
  on every upload, so you never need to touch those two files.

## Previewing on your own computer (optional)

With Node installed, run `node build.js` in this folder, then open `index.html`.
