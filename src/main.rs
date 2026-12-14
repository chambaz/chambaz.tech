use chrono::{Datelike, Utc};
use laravel::{
    Application,
    http::{Next, Request, Response, middleware},
    prelude::*,
    view::View,
};
use russet::{
    BuildContext, BuildError, BuildStage, BuildTask, Feed, Highlighting, MarkdownCollection,
    RussetConfig, RussetServiceProvider, Seo,
};

#[derive(serde::Deserialize)]
struct Site {
    title: String,
    description: String,
    base_url: String,
}

struct RequireEssayDates;

#[async_trait::async_trait]
impl BuildTask for RequireEssayDates {
    fn name(&self) -> &str {
        "writing dates"
    }

    fn stage(&self) -> BuildStage {
        BuildStage::BeforeRender
    }

    async fn run(&self, context: &BuildContext<'_>) -> russet::Result<()> {
        for post in context.content.entries("writing") {
            if post.date.is_none() {
                return Err(BuildError::other(format!(
                    "{}: missing essay date",
                    post.source_path.display()
                )));
            }
        }
        Ok(())
    }
}

fn main() -> std::process::ExitCode {
    let text = std::fs::read_to_string("data/site.toml").expect("read data/site.toml");
    let site: Site = toml::from_str(&text).expect("parse data/site.toml");
    Application::configure()
        .with_providers(|p| {
            p.add(RussetServiceProvider);
        })
        .with_config(move |c, _| {
            if std::env::var_os("APP_URL").is_none() {
                c.app.url.clone_from(&site.base_url);
            }
            let feed = |path: &str, title: &str| {
                Feed::atom(path)
                    .title(title)
                    .description(&site.description)
                    .author(&site.title)
            };
            c.section_mut::<RussetConfig>()
                .route("/")
                .route("/404.html")
                .route("/robots.txt")
                .build_task(RequireEssayDates)
                .seo(Seo::new().image("/og-image.jpg").image_alt(
                    "Adam Chambers - Experience Engineering, with a dark Game of Life board.",
                ))
                .smart_punctuation(true)
                .syntax_highlighting(Highlighting::light_dark("github-light", "github-dark"))
                .collection(
                    MarkdownCollection::new("writing")
                        .template("writing.page")
                        .index("/writing/", "writing.section")
                        .paginate(10)
                        .feed(feed("/atom.xml", &site.title).home("/"))
                        .feed(feed(
                            "/writing/atom.xml",
                            &format!("{} - Writing", site.title),
                        )),
                );
        })
        .with_middleware(|m, _| {
            m.append(layout);
        })
        .with_routing(|r, _| {
            r.routes(|route| {
                route.get("/", || async { view("index", ()) });
                route.get("/404.html", not_found);
                route.get("/robots.txt", robots);
                route.fallback(not_found);
            });
        })
        .run()
}

#[middleware]
async fn layout(request: Request, next: Next) -> laravel::Result<Response> {
    laravel::view::share("year", Utc::now().year());
    Ok(next.run(request).await)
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
