import { InterestsMap } from "./es.post";

export function buildPersonalizedFeedQuery(
    interests: InterestsMap,
    viewerFollowingUserIds: string[],
    viewerFollowingCompanyIds: string[],
    blockedEntityIds: string[],
    viewedPostIds: string[]
) {
    // const functions: any[] = [
    //     {
    //         script_score: {
    //             script: {
    //                 source: "Math.max(0, (doc['engagementScore'].size() == 0 ? 0 : doc['engagementScore'].value)) * 1.2",
    //             },
    //         },
    //     },
    //     {
    //         gauss: {
    //             createdAt: {
    //                 origin: "now",
    //                 scale: "7d",
    //                 decay: 0.5,
    //             },
    //         },
    //     },
    // ];

    const functions: any[] = [
        {
          script_score: {
            script: {
              source: `
                double e = doc['engagementScore'].size() == 0 ? 0 : doc['engagementScore'].value;
                return Math.log1p(e) * 1.2;
              `
            }
          }
        },
      
        {
          gauss: {
            createdAt: {
              origin: "now",
              scale: "3d",
              decay: 0.5
            }
          },
          weight: 5
        },
      
        {
          filter: {
            range: {
              createdAt: {
                gte: "now-6h"
              }
            }
          },
          weight: 10
        }
      ];
      

    Object.entries(interests.userScores || {}).forEach(([authorId, score]) => {
        if (score > 0 && !isNaN(score) && isFinite(score)) {
            functions.push({
                filter: { term: { "author.id": authorId } },
                weight: score * 3,
            });
        }
    });

    Object.entries(interests.tagScores || {}).forEach(([tagId, score]) => {
        if (score > 0 && !isNaN(score) && isFinite(score)) {
            functions.push({
                filter: {
                    nested: {
                        path: "hashtags",
                        query: {
                            term: { "hashtags.id": tagId }
                        }
                    }
                },
                weight: score * 3,
            });
        }
    });

    const blockedMustNot =
  blockedEntityIds.length > 0
    ? [
        {
          bool: {
            should: [
              { terms: { "author.id": blockedEntityIds } },
              { terms: { "postedFor.id": blockedEntityIds } },
            ],
            minimum_should_match: 1,
          },
        },
      ]
    : [];

    Object.entries(interests.companyScores || {}).forEach(([companyId, score]) => {
        if (score > 0 && !isNaN(score) && isFinite(score)) {
            functions.push({
                filter: { term: { "postedFor.id": companyId } },
                weight: score * 3,
            });
        }
    });
    const visibilityShould: any[] = [
        { term: { visibility: "PUBLIC" } },
    ];

    if (viewerFollowingUserIds.length > 0) {
        visibilityShould.push({
            bool: {
                must: [
                    { term: { visibility: "FOLLOWERS_ONLY" } },
                    { terms: { "author.id": viewerFollowingUserIds } },
                ],
            },
        });
    }

    if (viewerFollowingCompanyIds.length > 0) {
        visibilityShould.push({
            bool: {
                must: [
                    { term: { visibility: "FOLLOWERS_ONLY" } },
                    { terms: { "postedFor.id": viewerFollowingCompanyIds } },
                ],
            },
        });
    }

    return {
        query: {
            function_score: {
                query: {
                    bool: {
                        must: [
                            { term: { "author.status": "ACTIVE" } },
                            { term: { "processed": true } }, // only show processed posts
                            {
                                bool: {
                                    should: [
                                        { bool: { must_not: { exists: { field: "postedFor" } } } },
                                        { term: { "postedFor.status": "ACTIVE" } },
                                    ],
                                    minimum_should_match: 1,
                                },
                            },
                            {
                                bool: {
                                    should: visibilityShould,
                                    minimum_should_match: 1,
                                },
                            },
                        ],
                        must_not: [
                            ...(viewedPostIds.length > 0
                              ? [
                                  {
                                    terms: { id: viewedPostIds },
                                  },
                                ]
                              : []),
                            ...blockedMustNot,
                          ],

                        // Note: deletedAt filtering is handled in application layer
                        // since Elasticsearch doesn't handle null values well in queries
                    },
                },
                functions,
                score_mode: "sum",
                boost_mode: "sum",
                max_boost: 20,
            },
        },
        sort: [
            { _score: "desc" },
            { createdAt: "desc" },
            { id: "desc" },
        ],
    };
}

export function buildPostSearchQuery(term: string, followingIds?: string[], viewerEntityId?: string | null) {
    const ids = followingIds && followingIds.length > 0 ? followingIds : [];

    const visibilityShould: any[] = [
        { term: { visibility: "PUBLIC" } },
        { term: { "processed": true } },
    ];
    if (ids.length > 0) {
        visibilityShould.push({
            bool: {
                must: [
                    { term: { visibility: "FOLLOWERS_ONLY" } },
                    { terms: { "author.id": ids } },
                ],
            },
        });
    }
    if (viewerEntityId) {
        visibilityShould.push({
            bool: {
                should: [
                    { term: { "author.id": viewerEntityId } },
                    { term: { "postedFor.id": viewerEntityId } },
                ],
                minimum_should_match: 1,
            },
        });
    }

    return {
        bool: {
            should: [
                {
                    constant_score: {
                        filter: { match_phrase: { "content.autocomplete": term } },
                        boost: 10
                    }
                },
                {
                    multi_match: {
                        query: term,
                        fields: ["content.autocomplete"],
                        fuzziness: "AUTO"
                    }
                }
            ],
            minimum_should_match: 1,
            filter: [
                { term: { "author.status": "ACTIVE" } },
                { term: { processed: true } },
                {
                    bool: {
                        should: visibilityShould,
                        minimum_should_match: 1,
                    },
                },
            ],
            must_not: [
                { exists: { field: "deletedAt" } },
            ],
        }
    };
}



export function buildSearchParams(
    query: any,
    size: number,
    cursor?: { score: number; createdAt: string; id: string }
) {
    const params: any = {
        index: 'posts',
        size,
        query: query.query,
        sort: query.sort,
    };

    if (cursor) {
        params.search_after = [cursor.score, cursor.createdAt, cursor.id];
    }
    return params;
}