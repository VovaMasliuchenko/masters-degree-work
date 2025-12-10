package com.web.scraper.utils;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class WebDriverService {

    private final ChromeOptions chromeOptions;
    
    // Храним экземпляр драйвера здесь
    private WebDriver driver;

    @Autowired
    public WebDriverService(ChromeOptions chromeOptions) {
        this.chromeOptions = chromeOptions;
    }

    // Тот самый метод "Умного Синглтона"
    public WebDriver getDriver() {
        if (driver == null) {
            // 1. Если драйвера вообще нет -> создаем
            createNewDriver();
        } else {
            // 2. Если драйвер есть, проверяем, жив ли он
            try {
                // Пытаемся получить заголовок или адрес. 
                // Если браузер закрыт, тут вылетит исключение.
                driver.getCurrentUrl(); 
            } catch (Exception e) {
                // 3. Если получили ошибку (браузер закрыт/умер) -> пересоздаем
                System.out.println("Browser session was dead. Restarting...");
                createNewDriver();
            }
        }
        return driver;
    }

    private void createNewDriver() {
        driver = new ChromeDriver(chromeOptions);
        driver.manage().window().maximize();
    }

    // Метод для закрытия, если нужно освободить ресурсы вручную
    public void quitDriver() {
        if (driver != null) {
            try {
                driver.quit();
            } catch (Exception e) {
                // Игнорируем ошибки при закрытии
            } finally {
                driver = null; // Обнуляем переменную, чтобы getDriver() создал новый при следующем вызове
            }
        }
    }
}