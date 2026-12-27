package com.auction.system;

import com.auction.system.auth.TokenVerifier;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * The real application with {@link FakeTokenVerifier} in place of Firebase, for trying the API by hand:
 * {@code mvn spring-boot:test-run}, then send {@code Authorization: Bearer test:yourname}.
 * It lives on the test classpath, so it can never be part of the packaged application.
 */
public class DevServer {

    public static void main(String[] args) {
        SpringApplication.from(DistributedAuctionSystemApplication::main).with(FakeSignIn.class).run(args);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class FakeSignIn {
        @Bean
        @Primary
        TokenVerifier fakeTokenVerifier() {
            return new FakeTokenVerifier();
        }
    }
}
