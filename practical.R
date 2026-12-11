## -----------------------------------------------------------------------------
#| warning: false
#| message: false

# (1) libraries for data wrangling and visualization

library(tidyr)
library(dplyr)
library(ggplot2)
library(patchwork)
library(rsample)

# (2) libraries for spatial data manipulation and visualization

library(sf)
library(terra)
library(tidyterra)
library(viridis)

# (3) libraries for data analysis

library(caret)
library(corrplot)
library(MASS)
library(sjPlot)
library(performance)
library(glmnet)
library(randomForest)
library(permimp)
library(yardstick)



## -----------------------------------------------------------------------------
occ_data <- read.csv("E_viridulum_occ.csv")
bioclim_r <- rast("bioclim.tiff")


## -----------------------------------------------------------------------------
occ_data_sf <- occ_data %>% st_as_sf(coords = c("longitude", "latitude"),
                                     crs = 27700)


## -----------------------------------------------------------------------------
#| code-fold: show
#| fig-width: 6
#| fig-height: 6
#| fig-align: center
#| warning: false
#| message: false
ggplot() + 
  geom_spatraster(data=bioclim_r$bio_1) + 
  geom_sf(data=occ_data_sf,aes(color=factor(presence)),size=1)+
  scale_fill_viridis(name="Annual Mean Temperature",
                    direction = -1,
                    na.value = "transparent")+
  scale_color_manual(name="Occupancy status",
                     values=c("black","orange"),
                     labels=c("Absence","Presence"))



## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(rsample)

# set seed for consistent results
set.seed(123)

# intiial split
occ_split <- occ_data %>% 
  dplyr::select(-c("longitude","latitude")) %>% 
  rsample::initial_validation_split( prop = c(0.60,0.20), strata = presence)

# store each data set 
train_data <- training(occ_split)
val_data <- validation(occ_split)
test_data  <-  testing(occ_split)


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(caret)

scalingData <- train_data %>% 
  dplyr::select(-"presence") %>%
  preProcess(method = c("center", "scale"))

train_data[,-1] <- predict(scalingData,train_data[,-1] )
val_data[,-1] <- predict(scalingData,val_data[,-1] )
test_data[,-1] <- predict(scalingData,test_data[,-1] )



## -----------------------------------------------------------------------------
#| code-fold: show
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
ggplot(data= train_data,
       aes(x=factor(presence),
           y= bio_curr.1,fill=factor(presence))) +
  geom_boxplot()+
  labs(y="Annaul mean temperture",x="Occurrence status")+
  theme(legend.position = 'none')


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
#| webex.hide: "Click here to see the solution"
#| code-fold: show

ggplot(data= train_data,
       aes(x=factor(presence),
           y= bio_curr.12,fill=factor(presence))) +
  geom_boxplot()+
  labs(y="Annaul precipitation",x="Occurrence status")+
  theme(legend.position = 'none')


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
#| code-fold: show
library(corrplot)

cor(train_data[, -1]) %>%
corrplot( method = "color", tl.cex = 0.8, number.cex = 0.7)


## -----------------------------------------------------------------------------
full_model <- glm(presence~.,data=train_data,family="binomial")


## -----------------------------------------------------------------------------
final_model <- MASS::stepAIC(full_model,trace = 0)


## -----------------------------------------------------------------------------
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
#| code-fold: show
#| message: false
#| warning: false
sjPlot::plot_model(final_model, vline.color = "red",transform = NULL)


## -----------------------------------------------------------------------------
sjPlot::tab_model(final_model,transform = "exp")


## -----------------------------------------------------------------------------
#| code-fold: show
#| fig-width: 10
#| fig-height: 10
#| fig-align: center
performance::check_model(final_model,
                  check=c("pp_check","binned_residuals",
                          "outliers","qq","vif"),
                  residual_type = "normal")


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(glmnet)
set.seed(123)
x <- model.matrix(presence ~.-1, data = train_data)
y <- train_data$presence



## -----------------------------------------------------------------------------
fit.ridge <- glmnet(x, y, alpha = 0, family = "binomial")


## -----------------------------------------------------------------------------
#| code-fold: show
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
plot(fit.ridge, xvar = "lambda", label = TRUE)


## -----------------------------------------------------------------------------
cv.ridge <- cv.glmnet(x, y, alpha = 0, family = "binomial")
cv.ridge


## -----------------------------------------------------------------------------
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
#| code-fold: show
plot(cv.ridge)


## -----------------------------------------------------------------------------
#| webex.hide: "Click here to see the solution"
#| code-fold: show
fit.ridge.min.lambda <- glmnet(x, y, alpha = 0, 
                               family = "binomial",
                               lambda = cv.ridge$lambda.1se)


## -----------------------------------------------------------------------------
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
fit.lasso <- glmnet(x, y, alpha = 1, family = "binomial")
plot(fit.lasso)


## -----------------------------------------------------------------------------
#| fig-width: 4
#| fig-height: 4
#| fig-align: center
cv.lasso <- cv.glmnet(x, y, alpha = 1, family = "binomial")
plot(cv.lasso)


## -----------------------------------------------------------------------------
#| webex.hide: "Click here to see the solution"
#| code-fold: show
fit.lasso.min.lambda <- glmnet(x, y, alpha = 1, 
                               family = "binomial",
                               lambda = cv.lasso$lambda.1se)


## -----------------------------------------------------------------------------
train_data_f <- train_data %>% mutate(presence = as.factor(presence))


## -----------------------------------------------------------------------------
 
set.seed(123)
model.net <- train(
  presence ~.-1, data = train_data_f, method = "glmnet",
  trControl = trainControl("cv", number = 10),
  tuneLength = 10, family = "binomial")
 


## -----------------------------------------------------------------------------
fit.elastic.min.lambda <- glmnet(x, y, 
                          alpha = model.net$bestTune[1,1],
                          family ="binomial",
                          lambda = model.net$bestTune[1,2])


## -----------------------------------------------------------------------------

val.predict.glm <- predict(final_model, 
                           val_data,
                           type = "response") %>%
              cbind(val_data,pi =.) %>%
  mutate( truth =  factor(ifelse(presence  == 1, "presence", "absence"))) 



## -----------------------------------------------------------------------------
x.val <- model.matrix(presence ~.-1, data = val_data)



## -----------------------------------------------------------------------------
val.predict.ridge <- predict(fit.ridge.min.lambda,
                             x.val,
                             type = "response")[,1] %>%
                      cbind(val_data,pi = .) %>%
                      mutate( truth =  
            factor(ifelse(presence  == 1, "presence", "absence"))) 


## -----------------------------------------------------------------------------
#| webex.hide: "Click here to see the solution"
#| code-fold: show

val.predict.lasso <- predict(fit.lasso.min.lambda,
                             x.val,
                             type = "response")[,1] %>% cbind(val_data,pi=.) %>%
  mutate( truth =  
            factor(ifelse(presence  == 1, "presence", "absence")))

val.predict.elastic <- predict(fit.elastic.min.lambda,
                               x.val,
                               type = "response")[,1]%>% cbind(val_data,pi=.) %>%
  mutate( truth =
            factor(ifelse(presence  == 1, "presence", "absence")))


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(yardstick)
roc_auc(val.predict.glm, truth, pi,event_level = "second") 


## -----------------------------------------------------------------------------
levels(val.predict.glm$truth)


## -----------------------------------------------------------------------------

# Calculate AUC values
auc_values <- bind_rows(
  roc_auc(val.predict.glm, truth, pi,event_level = "second") 
  %>% mutate(model = "GLM"),
  roc_auc(val.predict.ridge, truth, pi,event_level = "second") 
  %>% mutate(model = "Ridge"),
  roc_auc(val.predict.lasso, truth, pi,event_level = "second") 
  %>% mutate(model = "Lasso"),
  roc_auc(val.predict.elastic, truth, pi,event_level = "second")
  %>% mutate(model = "Elastic"))

auc_values



## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 5
#| fig-align: center
#| code-fold: true

# Create ROC data
roc_data <- bind_rows(
  roc_curve(val.predict.glm, truth, pi,event_level = "second") 
  %>% mutate(model = "GLM"),
  roc_curve(val.predict.ridge, truth, pi,event_level = "second") 
  %>% mutate(model = "Ridge"),
  roc_curve(val.predict.lasso, truth, pi,event_level = "second") 
  %>% mutate(model = "Lasso"),
  roc_curve(val.predict.elastic, truth, pi,event_level = "second")
  %>% mutate(model = "Elastic")
)

# labels positioning
auc_values$x = 0.35
auc_values$y <- seq(0.5, 0.2, length.out = nrow(auc_values))
auc_values = auc_values %>% mutate(label = paste0(model,
                                  " (AUC = ",
                                  round(.estimate,2), ")"))

# plot the ROC curves
autoplot(roc_data)+aes(colour=model)+
    geom_text(data = auc_values, 
            aes(x = x, y = y, label = label, color = model),
            hjust = 0, size = 4, fontface = "bold",
            show.legend = FALSE)+
  scale_color_manual(name="Model",
                     values=c(Elastic = "tomato", GLM = "black", Lasso = "orange",
                              Ridge = "purple")) +
  theme(legend.position = "none")   # the coloured labels identify the models


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(rpart)
library(rpart.plot)

train_rf <- train_data %>%
  mutate(presence = factor(presence, levels = c(0, 1),
                           labels = c("absence", "presence")))


## -----------------------------------------------------------------------------
#| fig-width: 8
#| fig-height: 5
#| fig-align: center
fit.tree <- rpart(presence ~ ., data = train_rf, method = "class")
rpart.plot(fit.tree, type = 2, extra = 4)


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
fit.tree.minsplit <- rpart(presence ~ ., data = train_rf, method = "class",
                           minsplit = 100)
rpart.plot(fit.tree.minsplit, type = 2, extra = 4)


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
fit.tree.depth <- rpart(presence ~ ., data = train_rf, method = "class",
                        maxdepth = 3)
rpart.plot(fit.tree.depth, type = 2, extra = 4)


## -----------------------------------------------------------------------------
set.seed(123)
fit.tree.full <- rpart(presence ~ ., data = train_rf, method = "class",
                       control = rpart.control(cp = 0, xval = 10))
printcp(fit.tree.full)


## -----------------------------------------------------------------------------
cp_tab <- fit.tree.full$cptable
best <- which.min(cp_tab[, "xerror"])   
cp_tab[best, ]


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
fit.pruned <- prune(fit.tree.full, cp = cp_tab[best, "CP"])
rpart.plot(fit.pruned, type = 2, extra = 4)


## -----------------------------------------------------------------------------
#| message: false
#| warning: false
library(randomForest)


## -----------------------------------------------------------------------------
set.seed(123)
fit.rf <- randomForest(presence ~ ., data = train_rf,
                       ntree = 500, importance = TRUE,
                       keep.forest = TRUE, keep.inbag = TRUE)
fit.rf


## -----------------------------------------------------------------------------
#| eval: false
# fit.bag <- randomForest(presence ~ ., data = train_rf, mtry = 19, ntree = 500)


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 4
#| fig-align: center
#| code-fold: show
plot(fit.rf, main = "Error rates")
legend("topright", colnames(fit.rf$err.rate), col = 1:3, lty = 1:3)


## -----------------------------------------------------------------------------
#| fig-width: 6
#| fig-height: 5
#| fig-align: center
#| code-fold: show
varImpPlot(fit.rf, type = 1, scale = FALSE,
           main = "Permutation importance")


## -----------------------------------------------------------------------------
#| echo: false
#| fig-width: 5.6
#| fig-height: 5.4
#| fig-align: center
# confusion matrix: rows = predicted class, columns = true class
cm_cells <- data.frame(x = c(1, 2, 1, 2), y = c(2, 2, 1, 1),
                       label = c("True\npositive\n(TP)", "False\npositive\n(FP)",
                                 "False\nnegative\n(FN)", "True\nnegative\n(TN)"),
                       correct = c(TRUE, FALSE, FALSE, TRUE))
cm_rates <- data.frame(x = c(3.05, 3.05, 1, 2, 3.05), y = c(2, 1, -0.1, -0.1, -0.1),
                       name = c("PPV", "NPV", "TPR", "TNR", "CCR"),
                       formula = c("frac(TP, TP + FP)", "frac(TN, TN + FN)", "frac(TP, TP + FN)",
                                   "frac(TN, TN + FP)", "frac(TP + TN, n)"),
                       alias = c("", "", "(sensitivity)", "(specificity)", "(accuracy)"))
ggplot() +
  geom_tile(data = cm_cells, aes(x, y, fill = correct), colour = "grey30",
            width = 0.94, height = 0.94) +
  geom_text(data = cm_cells, aes(x, y, label = label), size = 5, lineheight = 0.9) +
  geom_text(data = cm_rates, aes(x, y + 0.24, label = name), size = 4.8, fontface = "bold") +
  geom_text(data = cm_rates, aes(x, y - 0.17, label = formula), parse = TRUE, size = 4.6) +
  geom_text(data = cm_rates, aes(x, y - 0.6, label = alias), size = 3.9, colour = "grey35") +
  annotate("text", x = 1.5, y = 3.05, label = "True class", fontface = "bold", size = 5.4) +
  annotate("text", x = c(1, 2), y = 2.65, label = c("Presence", "Absence"),
           fontface = "italic", size = 5) +
  annotate("text", x = -0.1, y = 1.5, label = "Predicted class", angle = 90,
           fontface = "bold", size = 5.4) +
  annotate("text", x = 0.35, y = c(2, 1), label = c("Presence", "Absence"), angle = 90,
           fontface = "italic", size = 5) +
  scale_fill_manual(values = c(`TRUE` = "#e5f5e0", `FALSE` = "#fdf3e9"), guide = "none") +
  coord_equal(xlim = c(-0.25, 3.6), ylim = c(-0.9, 3.25), clip = "off") +
  theme_void()


## -----------------------------------------------------------------------------
# Step (1) create a set with classification metrics we want to compute

eval_metric <- yardstick::metric_set( yardstick::accuracy,
                                       yardstick::sensitivity,
                                       yardstick::specificity,ppv,npv)



## -----------------------------------------------------------------------------
# Step (2) predicted probabilities and classes of the final model on the test set

test_results <- predict(fit.rf, test_data, type = "prob")[, "presence"] %>%
  cbind(test_data, pi = .) %>%
  mutate(truth = factor(ifelse(presence == 1, "presence", "absence")),
         predicted_class = factor(ifelse(pi > 0.5, "presence", "absence"),
                                  levels = c("absence", "presence")))



## -----------------------------------------------------------------------------
final_metrics <- eval_metric(test_results,
                             truth = truth,
                             estimate = predicted_class,
                             event_level = "second")
final_metrics


## -----------------------------------------------------------------------------
#| echo: false
# helper for the inline numbers below
pct <- function(m, metric) round(100 * m$.estimate[m$.metric == metric], 1)


## -----------------------------------------------------------------------------
current_climate <- bioclim_r
future_climate <- rast("bioclim_CMIP6.tiff")
names(current_climate) <- names(future_climate) <- paste("bio_curr", 1:19, sep = ".")


## -----------------------------------------------------------------------------
current_climate[[c(2, 4)]] <- current_climate[[c(2, 4)]] * 10


## -----------------------------------------------------------------------------
current_cells <- as.data.frame(current_climate, xy = TRUE, na.rm = TRUE)
future_cells <- as.data.frame(future_climate, xy = TRUE, na.rm = TRUE)

current_predictions_pi <- predict(fit.rf, predict(scalingData, current_cells[, -(1:2)]),
                                  type = "prob")[, "presence"]
future_predictions_pi <- predict(fit.rf, predict(scalingData, future_cells[, -(1:2)]),
                                 type = "prob")[, "presence"]


## -----------------------------------------------------------------------------
current_predictions_r <- rast(data.frame(current_cells[, 1:2], current_predictions_pi),
                              type = "xyz", crs = crs(current_climate))
future_predictions_r <- rast(data.frame(future_cells[, 1:2], future_predictions_pi),
                             type = "xyz", crs = crs(future_climate))


## -----------------------------------------------------------------------------
#| fig-width: 8
#| fig-height: 6
#| fig-align: center
#| code-fold: true
par(mfrow = c(1, 2))
plot(current_predictions_r, main = "Current distribution", range = c(0, 1))
plot(future_predictions_r, main = "Potential distribution", range = c(0, 1))


## -----------------------------------------------------------------------------
#| fig-width: 8
#| fig-height: 6
#| fig-align: center
#| webex.hide: "Click here to see the solution"
#| code-fold: show
#| message: false
#| warning: false

library(patchwork)

current_map  = ggplot()+
  geom_spatraster(data=current_predictions_r)+
  ggtitle("Current E. viridilum distribution")+
  scale_fill_viridis(name="Predicted occurrence \n probabilities",
                     limits = c(0, 1), na.value = "transparent")

future_map =ggplot()+
  geom_spatraster(data=future_predictions_r)+
  ggtitle("Potential E. viridilum distribution")+
  scale_fill_viridis(name="Predicted occurrence \n probabilities",
                     limits = c(0, 1), na.value = "transparent")


current_map + future_map  + plot_layout(ncol = 2,guides = "collect")


