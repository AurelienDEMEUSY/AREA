# Build context: poc/01-backend-frameworks
FROM maven:3.9.16-eclipse-temurin-25 AS build
WORKDIR /src
COPY candidates/spring/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY candidates/spring/src src
RUN mvn -q -B -DskipTests package && mkdir /x && cd /x && jar xf /src/target/area-spring-1.0.jar \
 && echo "{\"deps\": $(ls BOOT-INF/lib | wc -l), \"install_kb\": $(du -sk BOOT-INF/lib | cut -f1)}" > /meta.json

FROM eclipse-temurin:25.0.5.1_2-jre
WORKDIR /app
COPY --from=build /src/target/area-spring-1.0.jar app.jar
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["java", "-jar", "app.jar"]
