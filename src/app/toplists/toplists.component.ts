import { Component, OnDestroy, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { PodcastService } from "../services/podcast.service";
import { FavouritesService } from "../services/favourites.service";
import { ToastService } from "../services/toast.service";
import { Description } from "../pipes/description.pipe";
import { faHeart } from "@fortawesome/free-regular-svg-icons";
import {
  faInfoCircle,
  faTh,
  faList,
  faEyeSlash,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import Store from "electron-store";
import { Subscription } from "rxjs";

@Component({
  selector: "app-toplists",
  templateUrl: "./toplists.component.html",
  styleUrls: ["./toplists.component.css"],
  providers: [Description],
  standalone: false,
})
export class ToplistsComponent implements OnInit, OnDestroy {
  private favSubscription: Subscription;
  private routeSubscription: Subscription;

  private store = new Store();
  public podcasts = [];
  private allPodcasts = [];
  public ignored: string[] = [];
  // How many entries to request from iTunes so there are spare ones
  // to fill the list after ignoring some (iTunes RSS max is 200).
  private fetchLimit = 200;
  public amount: number;
  public categories = [];
  public category: String;
  public regions = [];
  public region: String;
  public favs: string[];
  public layout: string = "grid";

  public faHeart = faHeart;
  public faInfoCircle = faInfoCircle;
  public faTh = faTh;
  public faList = faList;
  public faEyeSlash = faEyeSlash;
  public faRotateLeft = faRotateLeft;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private podcastService: PodcastService,
    private favService: FavouritesService,
    private toast: ToastService,
    private descriptionPipe: Description
  ) {}

  ngOnInit() {
    this.amount = 50;
    this.categories = this.podcastService.getCategories();
    this.regions = this.podcastService.getRegions();
    this.layout = this.store.get("layout", "grid") as string;
    this.ignored = this.store.get("ignoredPodcasts", []) as string[];
    this.favSubscription = this.favService.favouriteTitles.subscribe(
      (value) => {
        this.favs = value;
      }
    );

    //Listen for changes in URL parameters
    this.routeSubscription = this.route.paramMap.subscribe((params) => {
      this.region =
        params.get("region") || (this.store.get("region", "us") as string);
      this.category = params.get("category") || "26";
      if (this.region && this.category) this.getPodcasts();
    });
  }

  ngOnDestroy() {
    if (this.favSubscription) this.favSubscription.unsubscribe();
    if (this.routeSubscription) this.routeSubscription.unsubscribe();
  }

  getPodcastsNavigation = () => {
    this.router.navigate([
      "/toplists",
      { region: this.region, category: this.category },
    ]);
  };

  getPodcasts = () => {
    this.podcastService
      .getToplist(this.region, this.category, this.fetchLimit)
      .subscribe((data) => {
        const entry = data["feed"]["entry"];
        this.allPodcasts = Array.isArray(entry) ? entry : entry ? [entry] : [];
        this.applyFilter();
      });
  };

  private applyFilter(): void {
    this.podcasts = this.allPodcasts
      .filter((p) => this.ignored.indexOf(this.getId(p)) === -1)
      .slice(0, this.amount);
  }

  private getId(p): string {
    return String(p["id"]["attributes"]["im:id"]);
  }

  ignorePodcast(p): void {
    const id = this.getId(p);
    if (this.ignored.indexOf(id) === -1) {
      this.ignored = [...this.ignored, id];
      this.store.set("ignoredPodcasts", this.ignored);
    }
    this.applyFilter();
    this.toast.toastSuccess(
      "Ignored \"" + p["im:name"]["label"] + "\". New suggestions loaded."
    );
  }

  resetIgnored(): void {
    this.ignored = [];
    this.store.set("ignoredPodcasts", this.ignored);
    this.applyFilter();
  }

  addPodcast(id): void {
    this.favService.addItunesFavourite(id);
  }

  showDescription(title, description): void {
    this.toast.modal(title, this.descriptionPipe.transform(description));
  }

  isFavourite = (title) => {
    return this.favs.indexOf(title) !== -1;
  };
}
