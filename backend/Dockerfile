FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /build
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
# Tests need the database folder outside this build context; run them with `mvn test`
RUN mvn -q -B -DskipTests package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=builder /build/target/distributed-auction-system-1.0.0.jar app.jar
CMD ["java", "-jar", "app.jar"]
