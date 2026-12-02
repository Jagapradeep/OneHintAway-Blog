package com.onehintaway.api.posts;

/** One search result: enough to show the post in the site's search panel and link to it. */
public record SearchHit(String slug, int number, String title, String pattern, String section) {
}
