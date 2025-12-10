package com.web.scraper.services;

import com.web.scraper.model.AvailableColor;
import com.web.scraper.model.Product;
import com.web.scraper.model.Review;
import com.web.scraper.repository.AvailableColorRepository;
import com.web.scraper.repository.ProductRepository;
import com.web.scraper.utils.WebDriverService;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.NoSuchElementException;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.interactions.Actions;
import org.openqa.selenium.support.ui.ExpectedCondition;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.*;

@Service
public class ScraperService {

    private final ChromeOptions chromeOptions;
    private final ProductRepository productRepository;
    private final AvailableColorRepository availableColorRepository;
    private final WebDriverService webDriverService;

    @Autowired
    public ScraperService(WebDriverService webDriverService, ChromeOptions chromeOptions, ProductRepository productRepository, AvailableColorRepository availableColorRepository) {
        this.webDriverService = webDriverService;
        this.chromeOptions = chromeOptions;
        this.productRepository = productRepository;
        this.availableColorRepository = availableColorRepository;
    }

    public List<Product> scrapeProduct(String productName) {
        int pageCount = 1;
        List<Product> productList = productRepository.findByKeyword(productName);
        if (productList.isEmpty() || productList.size() < 2000) {
            WebDriver webDriver = webDriverService.getDriver();
            webDriver.manage().window().maximize();
            WebDriverWait wait = new WebDriverWait(webDriver, Duration.ofSeconds(10));
            try {
                webDriver.get("https://epicentrk.ua/");
                Thread.sleep(3000);
                WebElement searchBox = webDriver.findElement(By.xpath("//input[contains(@type, 'search')]"));
                searchBox.click();
                Thread.sleep(1000);
                searchBox.sendKeys(productName);
                Thread.sleep(3000);
                WebElement searchButton = webDriver.findElement(By.xpath("//button[@data-testid='search-button']"));
                searchButton.click();
                Thread.sleep(4000);
                List<String> productLinks = new ArrayList<>();
                for (int i = 0; i < pageCount; i++) {
                    Thread.sleep(3000);
                    productLinks.addAll(webDriver.findElements(By.xpath("//li[@data-test-small-card]//div/a"))
                            .stream()
                            .map(webElement -> webElement.getAttribute("href"))
                            .toList());
                    Thread.sleep(1000);
                    webDriver.findElement(By.xpath("//a[@title='наступна сторінка']")).click();
                    Thread.sleep(5000);
                }
                int totalProducts = productLinks.size();
                int currentProduct = 0;
                        for (String productLink : productLinks) {
                            currentProduct++;
                            System.out.println(">>> Processing product " + currentProduct + " / " + totalProducts + " (" + (int)((currentProduct / (float)totalProducts) * 100) + "%)");
                            System.out.println("Link: " + productLink);
                            webDriver.navigate().to(productLink);
                            Thread.sleep(2000);

                            String productNameFromPage = webDriver.findElement(By.xpath("//h1")).getText();
                            boolean isProductPresent = productRepository.findByName(productNameFromPage).isPresent();
                            if (isProductPresent) continue;

                            Product product = new Product();
                            product.setKeyword(productName);
                            product.setName(productNameFromPage);
                            product.setPrice(webDriver.findElement(By.xpath("//div[@data-product-price-main]//data[@itemprop=\"price\"]")).getText());
                            product.setUrl(webDriver.getCurrentUrl());

                            List<WebElement> starElements = webDriver.findElements(By.xpath("//header//div[@data-rating-star-item]"));
                            int rating = 0;
                            for (WebElement starElement : starElements) {
                                String style = starElement.getAttribute("style");
                                if (style != null && style.contains("rgb(255, 195, 66)")) {
                                    rating++;
                                }
                            }
                            product.setRating(rating == 0 ? 3 : rating); // за замовчуванням рейтинг 3 якщо нема відгуків

                            List<WebElement> colorElements;

                            try {
                                colorElements = webDriver.findElements(By.xpath("//a/div[@class='_O-DPcbm5 _slCAVWtR']"));
                                if (colorElements.size() == 0) throw new NoSuchElementException("There are no elements!");
                            } catch (NoSuchElementException e) {
                                colorElements = webDriver.findElements(By.xpath("(//div[contains(@class, 'swiper-zoom-container')]/img)[1]"));
                            }

                            Set<AvailableColor> availableColors = new HashSet<>();
                            for (WebElement colorElement : colorElements) {
                                String color;
                                wait.until(attributeToBeNotEmpty(colorElement, "style", "src"));

                                if (colorElement.getAttribute("style").equals("")) {
                                    color = colorElement.getAttribute("src");
                                } else {
                                    String style = colorElement.getAttribute("style");
                                    int begin = style.indexOf('"');
                                    int end = style.indexOf('"', begin + 1);
                                    color = style.substring(begin + 1, end);
                                }

                                AvailableColor availableColor = availableColorRepository.findByColor(color)
                                        .orElseGet(() -> availableColorRepository.save(new AvailableColor(color)));
                                availableColors.add(availableColor);
                            }
                            product.setAvailableColors(availableColors);

                            Thread.sleep(2000);

                            List<WebElement> reviewTabs = webDriver.findElements(By.xpath("//li[contains(., 'Всі запитання та відгуки') or contains(., 'Відгуки')]"));

                            if (!reviewTabs.isEmpty() && reviewTabs.get(0).isDisplayed()) {
                                WebElement tab = reviewTabs.get(0);
                                Actions actions = new Actions(webDriver);

                                try {
                                    actions.moveToElement(tab).click().perform();
                                    Thread.sleep(3000);
                                    int maxClicks = 20;
                                    int clickCount = 0;

                                    while (clickCount < maxClicks) {
                                        try {
                                            List<WebElement> showMoreButtons = webDriver.findElements(
                                                    By.xpath("//*[contains(text(), 'Показати ще') and not(self::script)]")
                                            );
                                            WebElement visibleButton = null;
                                            for (WebElement btn : showMoreButtons) {
                                                if (btn.isDisplayed()) {
                                                    visibleButton = btn;
                                                    break;
                                                }
                                            }

                                            if (visibleButton != null) {
                                                actions.moveToElement(visibleButton)
                                                        .pause(Duration.ofMillis(500))
                                                        .click()
                                                        .perform();

                                                System.out.println("   [+] Натиснув 'Показати ще' (раз: " + (clickCount + 1) + ")");
                                                Thread.sleep(3000);
                                                clickCount++;
                                            } else {
                                                break;
                                            }
                                        } catch (Exception e) {
                                            System.out.println("   [!] Помилка кліку (можливо, кінець списку): " + e.getMessage());
                                            break;
                                        }
                                    }
                                    List<WebElement> reviewElements = webDriver.findElements(
                                            By.xpath("//p[@data-review-message or @itemprop='reviewBody']")
                                    );
                                    System.out.println("   [OK] Знайдено відгуків: " + reviewElements.size());

                                    for (WebElement element : reviewElements) {
                                        String text = element.getText().trim();
                                        if (!text.isEmpty()) {
                                            Review review = new Review(text, product);
                                            product.getReviews().add(review);
                                        }
                                    }
                                    productList.add(product);
                                } catch (Exception e) {
                                    System.out.println("Error processing reviews for " + productNameFromPage + ": " + e.getMessage());
                                    productList.add(product);
                                }
                            } else {
                                System.out.println("Skipping product: No reviews tab found for " + productNameFromPage);
                            }
                        }
            } catch (Exception e) {
                e.printStackTrace();
            } finally {
                webDriver.quit();
            }
            productRepository.saveAll(productList);

        } else {
            System.out.println("Product list already contains sufficient items or products for the given name.");
        }
        return productList;
    }

    public Product updateProduct(Product product) {
        if (product.getLastUpdated() != null && wasUpdatedInLast24Hours(product.getLastUpdated())) {
            System.out.println("Product was updated in the last 24 hours. Skipping update.");
            return product;
        }
        Calendar calendar = Calendar.getInstance();
        WebDriver webDriver = webDriverService.getDriver();
        WebDriverWait wait = new WebDriverWait(webDriver, Duration.ofSeconds(10));
        try {
            webDriver.navigate().to(product.getUrl());
            Thread.sleep(2000);
            String productNameFromPage = webDriver.findElement(By.xpath("//h1")).getText();
            WebElement priceElement = wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//div[@data-product-price-main]//data[@itemprop=\"price\"]/text()")));
            product.setName(productNameFromPage);
            product.setPrice(priceElement.getText());
            List<WebElement> starElements = webDriver.findElements(By.xpath("//header//div[@data-rating-star-item]"));
            int rating = 0;
            for (WebElement starElement : starElements) {
                String style = starElement.getAttribute("style");
                if (style != null && style.contains("rgb(255, 195, 66)")) {
                    rating++;
                }
            }
            product.setRating(rating == 0 ? 3 : rating);
            product.setLastUpdated(calendar.getTime());

            productRepository.save(product);

        } catch (Exception e) {
            e.printStackTrace();
        } finally {
            webDriver.quit();
        }
        return product;
    }

    private boolean wasUpdatedInLast24Hours(Date lastUpdated) {
        Calendar calendar = Calendar.getInstance();
        calendar.add(Calendar.HOUR, -24);
        Date twentyFourHoursAgo = calendar.getTime();
        return lastUpdated.after(twentyFourHoursAgo);
    }

    private ExpectedCondition<Boolean> attributeToBeNotEmpty(final WebElement element, final String attribute1, final String attribute2) {
        return new ExpectedCondition<Boolean>() {
            public Boolean apply(WebDriver driver) {
                String attrValue1 = element.getAttribute(attribute1);
                String attrValue2 = element.getAttribute(attribute2);
                return (attrValue1 != null && !attrValue1.isEmpty()) || (attrValue2 != null && !attrValue2.isEmpty());
            }

            @Override
            public String toString() {
                return String.format("either attribute '%s' or '%s' to be not empty for element %s", attribute1, attribute2, element);
            }
        };
    }
}
