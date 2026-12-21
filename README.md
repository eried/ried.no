# ried.no

Personal site and blog. Built by GitHub Pages with Jekyll on every push.

- Links and apps: `_data/links.yml`. The order in the file is the order on the page.
- New post: add `_posts/YYYY-MM-DD-title.md` with a `title:`.
- Drafts: `_drafts/`. Local only: the folder is in `.gitignore`.
- Comments: giscus, stored in this repo's Discussions (Announcements). The snippet is in `_layouts/post.html`.
- Preview: `bundle exec jekyll serve --drafts`, then open http://localhost:4000
- ried.cl only redirects here. It also hosts `app-ads.txt` and the app pages.
