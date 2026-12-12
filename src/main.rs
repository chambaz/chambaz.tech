use chrono::{Datelike, Utc};
use laravel::{
    Application,
    container::Inject,
    http::{Next, Request, Response, middleware},
    prelude::*,
    view::View,
};
use russet::{
    ContentRepository, Feed, Highlighting, MarkdownCollection, RussetConfig, RussetServiceProvider,
};

fn settings(file: &str) -> laravel::Result<toml::Table> {
    let text =
        std::fs::read_to_string(file).map_err(|e| laravel::Error::msg(format!("{file}: {e}")))?;
    toml::from_str(&text).map_err(|e| laravel::Error::msg(format!("{file}: {e}")))
}

fn main() -> std::process::ExitCode {
    let site = settings("config.toml").expect("site configuration");
    let author = site["title"].as_str().expect("site title").to_owned();
    let description = site["description"]
        .as_str()
        .expect("site description")
        .to_owned();
    let origin = site["base_url"].as_str().expect("site URL").to_owned();
    Application::configure()
        .with_providers(|p| {
            p.add(RussetServiceProvider);
        })
        .with_config(move |c, _| {
            if std::env::var_os("APP_URL").is_none() {
                c.app.url = origin.clone();
            }
            let feed = |path: &str, title: &str| {
                Feed::atom(path)
                    .title(title)
                    .description(&description)
                    .author(&author)
            };
            c.section_mut::<RussetConfig>()
                .route("/")
                .route("/404.html")
                .route("/robots.txt")
                .smart_punctuation(true)
                .syntax_highlighting(Highlighting::light_dark("github-light", "github-dark"))
                .collection(
                    MarkdownCollection::new("writing")
                        .permalink("/writing/{slug}/")
                        .template("writing.page")
                        .index("/writing/", "writing.section")
                        .paginate(10)
                        .feed(feed("/atom.xml", &author))
                        .feed(feed("/writing/atom.xml", &format!("{author} - Writing"))),
                );
        })
        .with_middleware(|m, _| {
            m.append(layout);
        })
        .with_routing(|r, _| {
            r.routes(|route| {
                route.get("/", home);
                route.get("/404.html", not_found);
                route.get("/robots.txt", robots);
                route.fallback(not_found);
            });
        })
        .run()
}

#[middleware]
async fn layout(request: Request, next: Next) -> laravel::Result<Response> {
    laravel::view::share("current_path", request.path().to_owned());
    laravel::view::share("info", settings("config.toml")?);
    laravel::view::share("portfolio", settings("data/portfolio.toml")?);
    laravel::view::share("year", Utc::now().year());
    Ok(next.run(request).await)
}

async fn home(content: Inject<ContentRepository>) -> View {
    let posts: Vec<_> = content.entries("writing").into_iter().take(3).collect();
    view("index", data! {posts})
}

async fn not_found() -> View {
    view("404", data! {not_found => true}).with_status(404)
}

async fn robots() -> String {
    format!(
        "User-agent: *\nDisallow:\nAllow: /\nSitemap: {}/sitemap.xml\n",
        laravel::config().app.url.trim_end_matches('/')
    )
}
