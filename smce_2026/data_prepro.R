# Spatial domain

uk_mask <- geodata::gadm(country='GBR', level=1,path=getwd())
class(uk_mask)


England_border <- uk_mask %>% 
  tidyterra::filter(!NAME_1 %in% c("Northern Ireland","Scotland","Wales" )) %>%
  st_as_sf() %>%
  st_transform(crs = 27700)

England_border_mainland <- England_border %>% st_cast("POLYGON") %>%
  dplyr::mutate(area = st_area(.)) %>%
  arrange(desc(area)) |>
  slice(1) 




uk_bio <- geodata::worldclim_country(country='GBR',var = "bio", level=1,path=getwd())


uk_bio <- project(uk_bio, "EPSG:27700")

bioclim_r <- terra::crop(uk_bio,England_border_mainland,mask=T)

# covariates

# occurrence data
occ_data <- read.csv("SDMdata.csv")
occ_data_sf <- occ_data %>% st_as_sf(coords = c("long", "lat"),
                                     crs = "+proj=longlat +datum=WGS84") %>% 
  st_transform(st_crs(England_border))  

occ_data_sf <- occ_data_sf[England_border_mainland,]
ggplot()+ tidyterra::geom_spatraster(data=bioclim_r$wc2.1_30s_bio_1)+geom_sf(data=England_border_mainland,alpha=0)+geom_sf(data=occ_data_sf)

names(bioclim_r) <- paste("bio",1:19,sep="_")

occ_data_df <- occ_data_sf %>%
  mutate(
    longitude = st_coordinates(.)[,1],
    latitude = st_coordinates(.)[,2]
  ) %>%
  st_drop_geometry()

write.csv(occ_data_df,file = "E_viridulum_occ.csv",row.names = F)
terra::writeRaster(bioclim_r,filename = "bioclim.tiff")