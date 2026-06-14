export function buildUserSearchQuery(term: string) {
  return {
    bool: {
      should: [
        {
          match_phrase: {
            "username": {
              query: term,
              boost: 5 
            }
          }
        },
        {
          match_phrase: {
            "name": {
              query: term,
              boost: 3
            }
          }
        },
        {
          match_phrase: {
            "bio": {
              query: term,
              boost: 1
            }
          }
        },
        {
          multi_match: {
            query: term,
            fields: [
              "username.autocomplete^5",
              "name.autocomplete^3",
              "bio.autocomplete^1"
            ],
            fuzziness: 1
          }
        }
      ],
      minimum_should_match: 1,
      filter: [
        { term: { "status": "ACTIVE" } }
      ]
    }
  }

  
}
