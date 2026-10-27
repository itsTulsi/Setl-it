package app.spliz.dto;

public class DiscoverabilityDto {
    private boolean name = false;
    private boolean mobile = false;
    private boolean upi = false;

    public DiscoverabilityDto() {
    }

    public DiscoverabilityDto(boolean name, boolean mobile, boolean upi) {
        this.name = name;
        this.mobile = mobile;
        this.upi = upi;
    }

    public boolean isName() {
        return name;
    }

    public void setName(boolean name) {
        this.name = name;
    }

    public boolean isMobile() {
        return mobile;
    }

    public void setMobile(boolean mobile) {
        this.mobile = mobile;
    }

    public boolean isUpi() {
        return upi;
    }

    public void setUpi(boolean upi) {
        this.upi = upi;
    }
}
