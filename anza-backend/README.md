# anza-backend

# seed users

## npm run seed -- --users=10 // seed users with input default is 1

# seed posts

## npm run seed -- --posts=10 // seed users with input default is 1

# seed post Likes
## npm run seed -- --likes=100 // seed

# seed post comments

## npm run seed -- --comments=100

# seed report category
## npm run seed -- --reportCategory
# seed entity report category

## seed notification type

# npm run seed -- --notificationType

## npm run seede -- --entityReportCategory
# when new field added to existing database table

# Indexs post to ElasticSearch
## npm run seed -- --indexPostsToElasticsearch

#Index users to ElasticSearch
## npm run seed -- --indexUsersToElasticsearch

## 1. npx prisma migrate dev --name write_name
## 2. npx prisma migrate deploy
## 3. npx prisma studio
## docker GUI environment
## docker run -d -p 9443:9443 -p 9000:9000 --name portainer --restart=always -v /var/run/docker.sock:/var/run/docker.sock -v portainer_data:/data portainer/portainer-ce:2.33.3


EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT=587
EMAIL_USER="myanza786@gmail.com"
EMAIL_PASS="sqwpidxpftfvmfev"
